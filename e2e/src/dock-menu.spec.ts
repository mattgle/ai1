import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { _electron as electron, expect, test } from "@playwright/test";
import { TheiaApp, TheiaWorkspace } from "@theia/playwright";
import { FakeOpenCodeServer } from "../../extensions/agents/lib/node/fake-opencode-server";
import { removeTempDir } from "./remove-temp-dir";

test("the Dock menu opens a new window without a workspace", async () => {
  test.skip(process.platform !== "darwin", "The Dock exists only on macOS.");
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "ai1-dock-menu-")));
  const workspace = path.join(root, "workspace");
  fs.mkdirSync(workspace);
  fs.mkdirSync(path.join(root, "config"));
  fs.writeFileSync(
    path.join(root, "config/settings.json"),
    JSON.stringify({ "ai1.welcome.startup": "never" }),
  );
  fs.writeFileSync(path.join(workspace, "dock-test.txt"), "Dock test\n");
  fs.mkdirSync(path.join(root, "state/opencode"), { recursive: true });
  const server = new FakeOpenCodeServer();
  server.sessions = [];
  await server.start();
  fs.writeFileSync(
    path.join(root, "state/opencode/service.json"),
    JSON.stringify({ url: server.baseUrl, password: server.password }),
  );
  const application =
    process.env.AI1_PACKAGED_RESOURCES ?? path.resolve(__dirname, "../../applications/electron");
  let running: Awaited<ReturnType<typeof electron.launch>> | undefined;
  try {
    running = await electron.launch({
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
    const first = await running.firstWindow();
    await new TheiaApp(first, new TheiaWorkspace(), true).waitForShellAndInitialized();
    await expect(first.locator("#files .theia-TreeNode", { hasText: "dock-test.txt" })).toBeVisible();
    expect(await running.evaluate(({ app }) => app.dock?.getMenu()?.items.map((item) => item.label))).toEqual(
      ["New Window"],
    );

    const opened = running.waitForEvent("window");
    await running.evaluate(({ app }) => app.dock!.getMenu()!.items[0].click());
    const second = await opened;
    await new TheiaApp(second, new TheiaWorkspace(), true).waitForShellAndInitialized();
    await expect(second.locator("#theia-left-content-panel")).toContainText(
      "You have not yet opened a folder.",
    );
    await expect(second.locator("#files .theia-TreeNode", { hasText: "dock-test.txt" })).toHaveCount(0);
    expect(running.windows()).toHaveLength(2);
    await expect(first.locator("#files .theia-TreeNode", { hasText: "dock-test.txt" })).toBeVisible();
  } finally {
    await running?.close();
    await server.stop();
    await removeTempDir(root);
  }
});
