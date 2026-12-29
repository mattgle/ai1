import { execFileSync, spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { _electron as electron, expect, test } from "@playwright/test";
import { TheiaApp, TheiaWorkspace } from "@theia/playwright";
import { FakeOpenCodeServer } from "../../extensions/agents/lib/node/fake-opencode-server";
import { clickTab } from "./click-tab";
import { removeTempDir } from "./remove-temp-dir";

test("a tab keeps its unread mark until its manual removal, also after a restart", async () => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "ai1-unread-tabs-")));
  const workspace = path.join(root, "workspace");
  fs.mkdirSync(workspace);
  fs.mkdirSync(path.join(root, "config"));
  fs.writeFileSync(
    path.join(root, "config/settings.json"),
    JSON.stringify({ "ai1.welcome.startup": "never" }),
  );
  fs.writeFileSync(path.join(workspace, "first.txt"), "First\n");
  fs.writeFileSync(path.join(workspace, "second.txt"), "Second\n");
  fs.mkdirSync(path.join(root, "state/opencode"), { recursive: true });
  const server = new FakeOpenCodeServer();
  server.sessions = [];
  await server.start();
  fs.writeFileSync(
    path.join(root, "state/opencode/service.json"),
    JSON.stringify({ url: server.baseUrl, password: server.password }),
  );
  const tmux = execFileSync("which", ["tmux"], { encoding: "utf8" }).trim();
  const socket = path.join(root, `tmux-${process.getuid!()}`, "default");
  const application =
    process.env.AI1_PACKAGED_RESOURCES ?? path.resolve(__dirname, "../../applications/electron");
  const launch = async () => {
    const running = await electron.launch({
      executablePath: process.env.AI1_E2E_EXECUTABLE,
      args: [
        ...(process.env.AI1_E2E_EXECUTABLE ? [] : [application]),
        "--no-sandbox",
        "--no-cluster",
        `--app-project-path=${application}`,
        `--user-data-dir=${root}/userdata`,
        `--electronUserData=${root}/userdata`,
        workspace,
      ],
      env: {
        ...process.env,
        THEIA_CONFIG_DIR: path.join(root, "config"),
        XDG_STATE_HOME: path.join(root, "state"),
        TMUX_TMPDIR: root,
        TMUX: "",
      },
    });
    const page = await running.firstWindow();
    await new TheiaApp(page, new TheiaWorkspace(), true).waitForShellAndInitialized();
    const tab = (name: string) => page.locator("#theia-main-content-panel .lm-TabBar-tab", { hasText: name });
    return { running, page, first: tab("first.txt"), second: tab("second.txt") };
  };
  let running: Awaited<ReturnType<typeof electron.launch>> | undefined;
  try {
    let app = await launch();
    running = app.running;
    for (const name of ["first.txt", "second.txt"]) {
      await app.page.locator("#files .theia-TreeNode", { hasText: name }).dblclick();
      await expect(
        app.page.locator("#theia-main-content-panel .lm-TabBar-tab.lm-mod-current", { hasText: name }),
      ).toBeVisible();
    }
    await expect(app.page.getByRole("textbox", { name: "Editor content", exact: true })).toBeFocused();

    // The key toggles the mark of the selected tab.
    await app.page.keyboard.press("Meta+Shift+u");
    await expect(app.second).toHaveClass(/ai1-tab-unread/);
    await expect(app.first).not.toHaveClass(/ai1-tab-unread/);
    expect(
      await app.second
        .locator(".lm-TabBar-tabLabel")
        .evaluate((node) => getComputedStyle(node, "::before").width),
    ).toBe("8px");
    await expect(app.second).toHaveCSS("box-shadow", /inset/);
    await app.page.keyboard.press("Meta+Shift+u");
    await expect(app.second).not.toHaveClass(/ai1-tab-unread/);
    await app.page.keyboard.press("Meta+Shift+u");
    await expect(app.second).toHaveClass(/ai1-tab-unread/);

    // Selection does not remove the mark.
    await clickTab(app.first);
    await expect(app.first).toHaveClass(/lm-mod-current/);
    await expect(app.second).toHaveClass(/ai1-tab-unread/);
    await clickTab(app.second);
    await expect(app.second).toHaveClass(/lm-mod-current/);
    await expect(app.second).toHaveClass(/ai1-tab-unread/);
    await app.page.keyboard.press("Meta+Shift+u");
    await expect(app.second).not.toHaveClass(/ai1-tab-unread/);

    // The context menu marks a tab that is not selected.
    await running.evaluate(({ Menu }) => {
      Menu.prototype.popup = function () {
        (globalThis as typeof globalThis & { tabMenu?: Electron.Menu }).tabMenu = this;
      };
    });
    const menuLabels = (target: NonNullable<typeof running>) =>
      target.evaluate(() =>
        (globalThis as typeof globalThis & { tabMenu?: Electron.Menu }).tabMenu?.items.map(
          (item) => item.label,
        ),
      );
    await clickTab(app.first, { button: "right" });
    await expect.poll(() => menuLabels(running!)).toContain("Mark Tab as Unread");
    expect(await menuLabels(running)).not.toContain("Mark Tab as Read");
    await running.evaluate(() => {
      (globalThis as typeof globalThis & { tabMenu?: Electron.Menu })
        .tabMenu!.items.find((item) => item.label === "Mark Tab as Unread")!
        .click();
    });
    await expect(app.first).toHaveClass(/ai1-tab-unread/);
    await expect(app.second).toHaveClass(/lm-mod-current/);

    await running.close();
    app = await launch();
    running = app.running;
    await expect(app.second).toHaveClass(/lm-mod-current/);
    await expect(app.first).toHaveClass(/ai1-tab-unread/);
    await clickTab(app.first);
    await expect(app.first).toHaveClass(/lm-mod-current/);
    await expect(app.first).toHaveClass(/ai1-tab-unread/);

    // The context menu removes the mark.
    await running.evaluate(({ Menu }) => {
      Menu.prototype.popup = function () {
        (globalThis as typeof globalThis & { tabMenu?: Electron.Menu }).tabMenu = this;
      };
    });
    await clickTab(app.first, { button: "right" });
    await expect.poll(() => menuLabels(running!)).toContain("Mark Tab as Read");
    expect(await menuLabels(running)).not.toContain("Mark Tab as Unread");
    await running.evaluate(() => {
      (globalThis as typeof globalThis & { tabMenu?: Electron.Menu })
        .tabMenu!.items.find((item) => item.label === "Mark Tab as Read")!
        .click();
    });
    await expect(app.first).not.toHaveClass(/ai1-tab-unread/);

    // The key also works while a terminal has focus.
    await app.page.keyboard.press("Meta+t");
    await expect(
      app.page.getByRole("textbox", { name: "New persistent terminal in", exact: true }),
    ).toBeFocused();
    await app.page.keyboard.press("Enter");
    await expect(app.page.locator(".xterm-helper-textarea:focus")).toHaveCount(1);
    const terminal = app.page.locator("#theia-main-content-panel .lm-TabBar-tab", {
      hasText: "sh · workspace",
    });
    await app.page.keyboard.press("Meta+Shift+u");
    await expect(terminal).toHaveClass(/ai1-tab-unread/);
    await clickTab(app.first);
    await expect(terminal).toHaveClass(/ai1-tab-unread/);
    await clickTab(terminal);
    await expect(app.page.locator(".xterm-helper-textarea:focus")).toHaveCount(1);
    await expect(terminal).toHaveClass(/ai1-tab-unread/);
    await app.page.keyboard.press("Meta+Shift+u");
    await expect(terminal).not.toHaveClass(/ai1-tab-unread/);
  } finally {
    await running?.close();
    await server.stop();
    spawnSync(tmux, ["-S", socket, "kill-server"]);
    await removeTempDir(root);
  }
});
