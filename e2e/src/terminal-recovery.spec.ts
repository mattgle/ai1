import { execFileSync, spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { _electron as electron, expect, test } from "@playwright/test";
import { TheiaApp, TheiaTextEditor, TheiaWorkspace } from "@theia/playwright";
import type { Terminal } from "xterm";
import { FakeOpenCodeServer } from "../../extensions/agents/lib/node/fake-opencode-server";
import { removeTempDir } from "./remove-temp-dir";
import { clickTab } from "./click-tab";

interface TerminalProbe {
  node: HTMLElement;
  terminalId: number;
  getTerminal(): Terminal;
  exitStatus?: unknown;
  shellTerminalServer: {
    resize(id: number, cols: number, rows: number): Promise<void>;
    getProcessId(id: number): Promise<number>;
    onDidOpenConnection(listener: () => void): void;
    onDidCloseConnection(listener: () => void): void;
  };
  fitAddon: { proposeDimensions(): { cols: number; rows: number } | undefined };
  connectionProvider: {
    connectionSource: {
      socket: {
        connected: boolean;
        disconnect(): void;
        connect(): void;
        io: { engine: { close(): void } };
      };
    };
  };
}

type ProbeWindow = Window & {
  ai1TerminalTest: TerminalProbe;
  ai1RecoveryEvents: { at: number; event: string; data?: unknown }[];
  ai1PendingRequests?: { ids?: number[]; error?: string };
};

let root: string;
let tmux: string;
let socket: string;
let server: FakeOpenCodeServer;
let running: Awaited<ReturnType<typeof electron.launch>> | undefined;
let app: TheiaApp;
let errors: string[];
let backendOutput: string;

test.beforeEach(async () => {
  const temporary = path.join(os.tmpdir(), "opencode");
  fs.mkdirSync(temporary, { recursive: true });
  root = fs.realpathSync(fs.mkdtempSync(path.join(temporary, "r")));
  const workspace = path.join(root, "workspace");
  for (const folder of [workspace, "home", "config", "state/opencode"].map((folder) =>
    path.isAbsolute(folder) ? folder : path.join(root, folder),
  )) {
    fs.mkdirSync(folder, { recursive: true });
  }
  fs.writeFileSync(path.join(workspace, "example.txt"), "Terminal recovery fixture\n");
  execFileSync("git", ["init", workspace], { stdio: "pipe" });
  fs.writeFileSync(
    path.join(root, "config/settings.json"),
    JSON.stringify({ "ai1.welcome.startup": "never", "files.autoSave": "off" }),
  );
  tmux = execFileSync("which", ["tmux"], { encoding: "utf8" }).trim();
  socket = path.join(root, `tmux-${process.getuid!()}`, "default");
  server = new FakeOpenCodeServer();
  server.sessions = [];
  await server.start();
  fs.writeFileSync(
    path.join(root, "state/opencode/service.json"),
    JSON.stringify({ url: server.baseUrl, password: server.password }),
  );
  const application =
    process.env.AI1_PACKAGED_RESOURCES ?? path.resolve(__dirname, "../../applications/electron");
  running = await electron.launch({
    executablePath: process.env.AI1_E2E_EXECUTABLE,
    args: [
      ...(process.env.AI1_E2E_EXECUTABLE ? [] : [application]),
      "--no-sandbox",
      ...(process.env.AI1_RECOVERY_BACKEND === "shared" ? ["--no-cluster"] : []),
      `--app-project-path=${application}`,
      `--user-data-dir=${root}/userdata`,
      `--electronUserData=${root}/userdata`,
      workspace,
    ],
    env: {
      ...process.env,
      HOME: path.join(root, "home"),
      ZDOTDIR: path.join(root, "home"),
      SHELL: "/bin/sh",
      THEIA_CONFIG_DIR: path.join(root, "config"),
      XDG_STATE_HOME: path.join(root, "state"),
      TMUX_TMPDIR: root,
      TMUX: "",
    },
  });
  backendOutput = "";
  for (const stream of [running.process().stdout, running.process().stderr]) {
    stream?.on("data", (chunk: Buffer) => {
      backendOutput = (backendOutput + chunk.toString()).slice(-100_000);
    });
  }
  const page = await running.firstWindow();
  errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (/webgl|context lost|connect|channel/i.test(message.text())) errors.push(message.text());
  });
  app = new TheiaApp(page, new TheiaWorkspace(), true);
  await app.waitForShellAndInitialized();
  await app.quickCommandPalette.type("New Persistent Terminal");
  await page.locator(".quick-input-widget .monaco-list-row", { hasText: "New Persistent Terminal" }).click();
  const picker = page.getByRole("textbox", { name: "New persistent terminal in", exact: true });
  await expect(picker).toBeFocused();
  await page.locator(".quick-input-widget .monaco-list-row", { hasText: "./ · workspace" }).click();
  const terminal = page.locator(".terminal-container", {
    has: page.locator(".xterm-helper-textarea:focus"),
  });
  await expect(terminal).toHaveCount(1);
  const id = (await terminal.getAttribute("id"))!;
  await page.evaluate((id) => {
    type Container = {
      _bindingDictionary: { _map: Map<unknown, unknown> };
      get(key: unknown): { getById(id: string): TerminalProbe };
    };
    const container = (window as unknown as { theia: { container: Container } }).theia.container;
    const key = [...container._bindingDictionary._map.keys()].find(
      (value) => typeof value === "symbol" && value.description === "TerminalService",
    );
    const browser = window as unknown as ProbeWindow;
    const widget = (browser.ai1TerminalTest = container.get(key).getById(id));
    browser.ai1RecoveryEvents = [];
    const record = (event: string, data?: unknown) =>
      browser.ai1RecoveryEvents.push({ at: performance.now(), event, data });
    const server = widget.shellTerminalServer;
    widget.shellTerminalServer = new Proxy(server, {
      get(target, key) {
        const value = Reflect.get(target, key);
        if (typeof value !== "function" || !["resize", "attach", "getProcessId"].includes(String(key)))
          return value;
        return (...args: unknown[]) => {
          record(`${String(key)}:send`, args);
          return Promise.resolve(Reflect.apply(value, target, args)).then(
            (result: unknown) => {
              record(`${String(key)}:done`, result);
              return result;
            },
            (error: unknown) => {
              record(`${String(key)}:error`, String(error));
              throw error;
            },
          );
        };
      },
    });
    server.onDidOpenConnection(() => record("terminal-rpc:open"));
    server.onDidCloseConnection(() => record("terminal-rpc:close"));
  }, id);
});

async function bounded<T>(promise: Promise<T>, ms = 5000): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Diagnostic operation exceeds ${ms} ms`)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

test.afterEach(async () => {
  const info = test.info();
  try {
    if (running) {
      try {
        if (info.status !== info.expectedStatus) {
          await info.attach("backend-output", { body: backendOutput, contentType: "text/plain" });
          const processes = execFileSync("ps", ["-axo", "pid,ppid,%cpu,rss,command"], { encoding: "utf8" });
          const owned = processes.split("\n").filter((line) => line.includes(root));
          await info.attach("test-processes", { body: owned.join("\n"), contentType: "text/plain" });
          for (const pid of new Set([
            running.process().pid!,
            ...owned
              .filter((line) => Number(line.trim().split(/\s+/)[2]) > 20 || line.includes("/backend/main.js"))
              .map((line) => Number(line.trim().split(/\s+/)[0])),
          ])) {
            const filename = info.outputPath(`process-${pid}.sample.txt`);
            const result = spawnSync("sample", [String(pid), "1", "-file", filename], { timeout: 5000 });
            if (result.status === 0) await info.attach(`process-${pid}`, { path: filename });
          }
          await info.attach("terminal-state", {
            body: JSON.stringify(
              {
                state: await bounded(snapshot()).catch(String),
                metrics: await bounded(running.evaluate(({ app }) => app.getAppMetrics())).catch(String),
                clients: clients(),
                tui: tuiState(),
                pane: execFileSync(tmux, ["-S", socket, "capture-pane", "-p", "-t", "ai1-1"], {
                  encoding: "utf8",
                }),
                errors,
              },
              null,
              2,
            ),
            contentType: "application/json",
          });
          await app.page
            .screenshot({ path: info.outputPath("terminal-failure.png"), timeout: 5000 })
            .catch(async (error) => {
              await info.attach("screenshot-error", { body: String(error), contentType: "text/plain" });
            });
        }
      } finally {
        if (info.status !== info.expectedStatus) {
          await bounded(
            running.evaluate(({ BrowserWindow }) => {
              for (const window of BrowserWindow.getAllWindows()) window.destroy();
            }),
          ).catch(() => running!.process().kill("SIGKILL"));
        }
        await bounded(running.close()).catch(() => running!.process().kill("SIGKILL"));
        running = undefined;
      }
    }
  } finally {
    await server?.stop();
    if (tmux && socket) spawnSync(tmux, ["-S", socket, "kill-server"]);
    if (root) await removeTempDir(root);
  }
});

function clients(): { width: number; height: number }[] {
  return execFileSync(tmux, ["-S", socket, "list-clients", "-F", "#{client_width} #{client_height}"], {
    encoding: "utf8",
    timeout: 5000,
  })
    .trim()
    .split("\n")
    .map((line) => {
      const [width, height] = line.split(" ").map(Number);
      return { width, height };
    });
}

async function snapshot() {
  return bounded(
    app.page.evaluate(() => {
      const widget = (window as unknown as ProbeWindow).ai1TerminalTest;
      const terminal = widget.getTerminal();
      const screen = widget.node.querySelector<HTMLElement>(".xterm-screen")!;
      return {
        id: widget.node.id,
        terminalId: widget.terminalId,
        exitStatus: widget.exitStatus,
        events: (window as unknown as ProbeWindow).ai1RecoveryEvents,
        width: widget.node.clientWidth,
        height: widget.node.clientHeight,
        screenWidth: screen.clientWidth,
        screenHeight: screen.clientHeight,
        cols: terminal.cols,
        rows: terminal.rows,
        proposed: widget.fitAddon.proposeDimensions(),
        viewport: { width: window.innerWidth, height: window.innerHeight },
        text: Array.from({ length: terminal.buffer.active.length }, (_, i) =>
          terminal.buffer.active.getLine(i)?.translateToString(true),
        ).join("\n"),
      };
    }),
  );
}

async function expectFitted(): Promise<void> {
  await expect
    .poll(
      async () => {
        const state = await snapshot();
        return {
          columns: state.cols === state.proposed?.cols,
          rows: state.rows === (state.proposed?.rows ?? 0) - 1,
          width: state.width - state.screenWidth >= 0 && state.width - state.screenWidth < 32,
          clients: clients().every((client) => client.width === state.cols && client.height === state.rows),
        };
      },
      { timeout: 10000 },
    )
    .toEqual({ columns: true, rows: true, width: true, clients: true });
}

async function resize(width: number, height: number): Promise<void> {
  const bounds = await running!.evaluate(
    ({ BrowserWindow }, size) => {
      const window = BrowserWindow.getAllWindows()[0];
      window.setSize(size.width, size.height);
      return window.getContentBounds();
    },
    { width, height },
  );
  await expect
    .poll(async () => (await snapshot()).viewport)
    .toEqual({ width: bounds.width, height: bounds.height });
  await expectFitted();
}

interface TuiState {
  pid: number;
  cols: number;
  rows: number;
  paints: number;
  input: string;
}

function tuiState(): TuiState | undefined {
  const filename = path.join(root, "tui-state");
  return fs.existsSync(filename) ? JSON.parse(fs.readFileSync(filename, "utf8")) : undefined;
}

async function startTui(mouse = false): Promise<void> {
  const script = path.resolve(__dirname, "fixtures/terminal-tui.cjs");
  await app.page.keyboard.type(
    `'${process.execPath}' '${script}' '${path.join(root, "tui-state")}'${mouse ? " --mouse" : ""}`,
  );
  await app.page.keyboard.press("Enter");
  await expect.poll(() => tuiState()?.paints).toBeGreaterThan(0);
}

async function openEditor(): Promise<TheiaTextEditor> {
  await app.page.keyboard.press("Meta+p");
  await app.page.locator(".quick-input-widget input").fill("example.txt");
  await app.page.locator(".quick-input-widget .monaco-list-row", { hasText: "example.txt" }).first().click();
  const editor = new TheiaTextEditor(path.join(root, "workspace/example.txt"), app);
  await editor.waitForVisible();
  return editor;
}

async function expectTuiFitted(): Promise<void> {
  await expect
    .poll(
      async () => {
        const terminal = await snapshot();
        const state = tuiState();
        return (
          state?.cols === terminal.cols &&
          state?.rows === terminal.rows - 1 &&
          terminal.text.split("\n")[0] ===
            `SIZE ${state.cols}x${state.rows} INPUT ${JSON.stringify(state.input).slice(1, -1)} `
              .padEnd(state.cols - 1, ".")
              .slice(0, state.cols - 1) +
              "#"
        );
      },
      { timeout: 10000 },
    )
    .toBe(true);
}

test("Command-C copies a mouse selection and Control-C still reaches the terminal", async () => {
  test.skip(process.platform !== "darwin", "Command-C is the macOS copy shortcut.");
  await resize(1200, 850);
  await startTui();
  await expectTuiFitted();
  const previousClipboard = await running!.evaluate(({ clipboard }) =>
    clipboard.availableFormats().map((format) => ({
      format,
      data: clipboard.readBuffer(format).toString("base64"),
    })),
  );
  const sentinel = `AI1 clipboard check ${path.basename(root)}`;
  const selection = "ROW 2";
  try {
    await running!.evaluate(({ clipboard }, text) => clipboard.writeText(text), sentinel);
    const bounds = await app.page.evaluate(() => {
      const widget = (window as unknown as ProbeWindow).ai1TerminalTest;
      const terminal = widget.getTerminal();
      const rect = widget.node.querySelector(".xterm-screen")!.getBoundingClientRect();
      return {
        x: rect.x,
        y: rect.y,
        cellWidth: rect.width / terminal.cols,
        cellHeight: rect.height / terminal.rows,
      };
    });
    await app.page.mouse.move(bounds.x + bounds.cellWidth * 0.2, bounds.y + bounds.cellHeight * 1.5);
    await app.page.mouse.down();
    await app.page.mouse.move(bounds.x + bounds.cellWidth * 5.2, bounds.y + bounds.cellHeight * 1.5, {
      steps: 5,
    });
    await app.page.mouse.up();
    await expect
      .poll(() =>
        app.page.evaluate(() =>
          (window as unknown as ProbeWindow).ai1TerminalTest.getTerminal().getSelection(),
        ),
      )
      .toBe(selection);
    await app.page.keyboard.press("Meta+c");
    await expect
      .poll(() => running!.evaluate(({ clipboard }) => clipboard.readText()), { timeout: 5000 })
      .toBe(selection);
    expect(tuiState()?.input).toBe("");
    await app.page.evaluate(() =>
      (window as unknown as ProbeWindow).ai1TerminalTest.getTerminal().clearSelection(),
    );
    await app.page.keyboard.press("Meta+c");
    expect(await running!.evaluate(({ clipboard }) => clipboard.readText())).toBe(selection);
    await app.page.keyboard.press("Control+c");
    await expect.poll(() => tuiState()?.input).toBe("\x03");
  } finally {
    await running!.evaluate(
      ({ clipboard }, saved) => {
        // Restore all saved formats unless the owner copies something else during the check.
        if (![saved.sentinel, saved.selection].includes(clipboard.readText())) return;
        clipboard.clear();
        for (const entry of saved.previousClipboard) {
          clipboard.writeBuffer(entry.format, Buffer.from(entry.data, "base64"));
        }
      },
      { previousClipboard, sentinel, selection },
    );
  }
});

test("a terminal program can still request mouse input", async () => {
  await resize(1200, 850);
  await startTui(true);
  await expectTuiFitted();
  await expect
    .poll(() =>
      app.page.evaluate(
        () => (window as unknown as ProbeWindow).ai1TerminalTest.getTerminal().modes.mouseTrackingMode,
      ),
    )
    .toBe("vt200");
  const bounds = await app.page.evaluate(() => {
    const widget = (window as unknown as ProbeWindow).ai1TerminalTest;
    const terminal = widget.getTerminal();
    const rect = widget.node.querySelector(".xterm-screen")!.getBoundingClientRect();
    return {
      x: rect.x + (rect.width / terminal.cols) * 2.5,
      y: rect.y + (rect.height / terminal.rows) * 1.5,
    };
  });
  await app.page.mouse.click(bounds.x, bounds.y);
  await expect.poll(() => tuiState()?.input).toBe("\x1b[<0;3;2M\x1b[<0;3;2m");
});

test("a full-screen program follows repeated app-window resizes", async () => {
  await startTui();
  for (const [width, height] of [
    [1200, 850],
    [1500, 950],
    [1000, 700],
    [1400, 900],
  ]) {
    await resize(width, height);
    await expectTuiFitted();
  }
  const id = (await snapshot()).id;
  await app.page.keyboard.press("Meta+p");
  await app.page.locator(".quick-input-widget input").fill("example.txt");
  await app.page.locator(".quick-input-widget .monaco-list-row", { hasText: "example.txt" }).first().click();
  await expect(app.page.locator(`[id="${id}"]`)).toBeHidden();
  await running!.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1000, 700));
  await expect.poll(async () => (await snapshot()).viewport.width).toBe(1000);
  await clickTab(app.page.locator(`[id="shell-tab-${id}"]`));
  await expectFitted();
  await expectTuiFitted();
  await app.page.keyboard.type("resized");
  await expect.poll(() => tuiState()?.input).toBe("resized");
});

test("a terminal remains usable after its graphics context fails to recover", async () => {
  await resize(1200, 850);
  const before = await snapshot();
  const panePid = execFileSync(tmux, ["-S", socket, "display-message", "-p", "-t", "ai1-1", "#{pane_pid}"], {
    encoding: "utf8",
  }).trim();
  await app.page.evaluate(() => {
    const widget = (window as unknown as ProbeWindow).ai1TerminalTest;
    const context = Array.from(widget.node.querySelectorAll("canvas"))
      .map((canvas) => canvas.getContext("webgl2"))
      .find(Boolean);
    const loss = context?.getExtension("WEBGL_lose_context");
    if (!loss) throw new Error("The test requires a WebGL context.");
    loss.loseContext();
  });
  await app.page.keyboard.type("printf 'AI1_AFTER_LOSS\\n'; printf ok > ../recovery-result");
  await app.page.keyboard.press("Enter");
  await expect.poll(() => fs.existsSync(path.join(root, "recovery-result"))).toBe(true);
  await expect.poll(async () => (await snapshot()).text).toContain("AI1_AFTER_LOSS");
  await expect(app.page.locator(".terminal-container .xterm-rows")).toContainText("AI1_AFTER_LOSS", {
    timeout: 10000,
  });
  await resize(1400, 900);
  expect((await snapshot()).terminalId).toBe(before.terminalId);
  expect(
    execFileSync(tmux, ["-S", socket, "display-message", "-p", "-t", "ai1-1", "#{pane_pid}"], {
      encoding: "utf8",
    }).trim(),
  ).toBe(panePid);
});

for (const mode of [
  "pause",
  "disconnect",
  "pause-and-disconnect",
  "transport-cut",
  "pause-and-transport-cut",
]) {
  test(`a full-screen terminal recovers after ${mode}`, async () => {
    await resize(1200, 850);
    await startTui();
    await expectTuiFitted();
    const before = tuiState()!;
    const cdp = await app.page.context().newCDPSession(app.page);
    if (mode.includes("transport-cut"))
      await app.page.evaluate(() => {
        (
          window as unknown as ProbeWindow
        ).ai1TerminalTest.connectionProvider.connectionSource.socket.io.engine.close();
      });
    if (mode.includes("disconnect"))
      await app.page.evaluate(() => {
        (
          window as unknown as ProbeWindow
        ).ai1TerminalTest.connectionProvider.connectionSource.socket.disconnect();
      });
    try {
      if (mode.includes("pause")) await cdp.send("Page.setWebLifecycleState", { state: "frozen" });
      execFileSync(tmux, ["-S", socket, "send-keys", "-t", "ai1-1", "-l", "background"], { timeout: 5000 });
      await expect.poll(() => tuiState()?.input).toBe("background");
    } finally {
      if (mode.includes("pause")) await cdp.send("Page.setWebLifecycleState", { state: "active" });
      await cdp.detach();
    }
    if (mode.includes("disconnect"))
      await app.page.evaluate(() => {
        (
          window as unknown as ProbeWindow
        ).ai1TerminalTest.connectionProvider.connectionSource.socket.connect();
      });
    await expect
      .poll(() =>
        app.page.evaluate(
          () =>
            (window as unknown as ProbeWindow).ai1TerminalTest.connectionProvider.connectionSource.socket
              .connected,
        ),
      )
      .toBe(true);
    await expectTuiFitted();
    await app.page.keyboard.type("awake");
    await expect.poll(() => tuiState()?.input).toBe("backgroundawake");
    await resize(1400, 900);
    await expectTuiFitted();
    expect(tuiState()?.pid).toBe(before.pid);
  });
}

test("queued backend requests and unsaved edits survive repeated connection cuts", async () => {
  await resize(1200, 850);
  await startTui();
  const before = await snapshot();
  const editor = await openEditor();
  const unsaved = "Unsaved text survives connection recovery.";
  await editor.replaceLineWithLineNumber(unsaved, 1);
  expect(fs.readFileSync(path.join(root, "workspace/example.txt"), "utf8")).not.toContain(unsaved);
  await clickTab(app.page.locator(`[id="shell-tab-${before.id}"]`));
  for (let cycle = 0; cycle < 4; cycle++) {
    await app.page.evaluate(() => {
      const browser = window as unknown as ProbeWindow;
      const widget = browser.ai1TerminalTest;
      widget.connectionProvider.connectionSource.socket.disconnect();
      browser.ai1PendingRequests = {};
      void Promise.all(
        Array.from({ length: 3 }, () => widget.shellTerminalServer.getProcessId(widget.terminalId)),
      ).then(
        (ids) => {
          browser.ai1PendingRequests = { ids };
        },
        (error) => {
          browser.ai1PendingRequests = { error: String(error) };
        },
      );
    });
    for (const text of ["a", "b"]) {
      const input = tuiState()!.input + text;
      execFileSync(tmux, ["-S", socket, "send-keys", "-t", "ai1-1", "-l", text], { timeout: 5000 });
      await expect.poll(() => tuiState()?.input).toBe(input);
    }
    await app.page.evaluate(() => {
      (window as unknown as ProbeWindow).ai1TerminalTest.connectionProvider.connectionSource.socket.connect();
    });
    await expect
      .poll(
        () => app.page.evaluate(() => (window as unknown as ProbeWindow).ai1PendingRequests?.ids?.length),
        { timeout: 10000 },
      )
      .toBe(3);
    await resize(cycle % 2 ? 1200 : 1400, cycle % 2 ? 850 : 900);
    await expectTuiFitted();
    expect((await snapshot()).terminalId).toBe(before.terminalId);
  }
  await clickTab(app.page.locator("#theia-main-content-panel .lm-TabBar-tab", { hasText: "example.txt" }));
  expect(await editor.textContentOfLineByLineNumber(1)).toBe(unsaved);
  await app.page.keyboard.press("Meta+s");
  await expect
    .poll(() => fs.readFileSync(path.join(root, "workspace/example.txt"), "utf8"))
    .toContain(unsaved);
  expect(
    errors.filter((error) => /no local service handler|reconnect failed|already registered/i.test(error)),
  ).toEqual([]);
});

(process.env.AI1_RECOVERY_SOAK === "1" ? test : test.skip)(
  "the app recovers after idle time and a suspended renderer exceeds the heartbeat timeout",
  async () => {
    test.setTimeout(540_000);
    await resize(1200, 850);
    await startTui();
    const before = await snapshot();
    const initialMetrics = await running!.evaluate(({ app }) => app.getAppMetrics());
    const rendererPid = await running!.evaluate(({ BrowserWindow }) => {
      const contents = BrowserWindow.getAllWindows()[0].webContents;
      contents.setBackgroundThrottling(true);
      return contents.getOSProcessId();
    });
    // Six minutes crosses Chromium's intensive background-timer threshold.
    await new Promise((resolve) => setTimeout(resolve, 360_000));
    process.kill(rendererPid, "SIGSTOP");
    try {
      // The renderer cannot answer Socket.IO heartbeats while the process is suspended.
      await new Promise((resolve) => setTimeout(resolve, 65_000));
      execFileSync(tmux, ["-S", socket, "send-keys", "-t", "ai1-1", "-l", "suspended"], { timeout: 5000 });
      await expect.poll(() => tuiState()?.input).toBe("suspended");
    } finally {
      process.kill(rendererPid, "SIGCONT");
      await bounded(
        running!.evaluate(({ BrowserWindow }) =>
          BrowserWindow.getAllWindows()[0].webContents.setBackgroundThrottling(false),
        ),
      );
    }
    await expectTuiFitted();
    await app.page.keyboard.type("awake");
    await expect.poll(() => tuiState()?.input).toBe("suspendedawake");
    await resize(1400, 900);
    await expectTuiFitted();
    expect((await snapshot()).terminalId).toBe(before.terminalId);
    const editor = await openEditor();
    await editor.replaceLineWithLineNumber("Save works after idle and renderer suspension.", 1);
    await app.page.keyboard.press("Meta+s");
    await expect
      .poll(() => fs.readFileSync(path.join(root, "workspace/example.txt"), "utf8"))
      .toContain("Save works after idle and renderer suspension.");
    const finalMetrics = await bounded(running!.evaluate(({ app }) => app.getAppMetrics()));
    await test.info().attach("idle-process-metrics", {
      body: JSON.stringify({ initialMetrics, finalMetrics }, null, 2),
      contentType: "application/json",
    });
    expect(
      errors.filter((error) => /no local service handler|reconnect failed|already registered/i.test(error)),
    ).toEqual([]);
  },
);
