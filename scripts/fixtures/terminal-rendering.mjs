import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import ts from "typescript";

const root = path.resolve(import.meta.dirname, "../..");

export async function prepareTerminalFixture(page, persistent = true) {
  const sources = Object.fromEntries(
    Object.entries({
      base: "node_modules/@theia/core/src/browser/widgets/widget.ts",
      options: "node_modules/@theia/terminal/src/browser/base/terminal-widget.ts",
      terminal: "node_modules/@theia/terminal/src/browser/terminal-widget-impl.ts",
      persistent: "extensions/agents/src/browser/persistent-terminal-widget.ts",
    }).map(([name, relative]) => [
      name,
      ts.transpileModule(fs.readFileSync(path.join(root, relative), "utf8"), {
        fileName: relative,
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
          experimentalDecorators: true,
        },
      }).outputText,
    ]),
  );
  const bundle = await build({
    stdin: {
      contents: `
        import * as widgets from "@lumino/widgets";
        import * as messaging from "@lumino/messaging";
        import * as events from "@theia/core/lib/common/event";
        import * as disposable from "@theia/core/lib/common/disposable";
        import * as promises from "@theia/core/lib/common/promise-util";
        import * as keys from "@theia/core/lib/common/keys";
        import * as terminal from "xterm";
        import * as fit from "xterm-addon-fit";
        import * as webgl from "xterm-addon-webgl";
        import URI from "@theia/core/lib/common/uri";
        import debounce from "p-debounce";
        globalThis.terminalDependencies = {
          widgets, messaging, events, disposable, promises, keys, terminal, fit, webgl, URI, debounce
        };
      `,
      resolveDir: root,
    },
    bundle: true,
    write: false,
    platform: "browser",
    format: "iife",
  });
  assert.equal(bundle.errors.length, 0);
  await page.route("http://terminal.test/", (route) =>
    route.fulfill({ contentType: "text/html", body: "<html><head></head><body></body></html>" }),
  );
  await page.goto("http://terminal.test/");
  for (const relative of [
    "node_modules/@lumino/widgets/style/widget.css",
    "node_modules/@lumino/widgets/style/dockpanel.css",
    "node_modules/@lumino/widgets/style/tabbar.css",
    "node_modules/@theia/terminal/src/browser/style/terminal.css",
    "node_modules/xterm/css/xterm.css",
    "extensions/agents/src/browser/style/terminal-appearance.css",
  ]) {
    await page.addStyleTag({ content: fs.readFileSync(path.join(root, relative), "utf8") });
  }
  await page.addStyleTag({
    content: "body { margin: 0; } #fixture-panel { position: absolute; inset: 0; }",
  });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.evaluate(
    ({ sources, persistent }) => {
      const { document, window } = globalThis;
      const d = globalThis.terminalDependencies;
      const decorators = {
        inject: () => () => {},
        injectable: () => (value) => value,
        named: () => () => {},
        postConstruct: () => () => {},
        unmanaged: () => () => {},
        decorate: () => {},
      };
      const common = { ...d.events, ...d.disposable };
      const browser = { ...d.widgets, ...d.messaging, ...d.keys, isFirefox: false };
      const load = (source, dependencies) => {
        const module = { exports: {} };
        new Function("require", "module", "exports", source)(
          (id) => {
            if (!Object.hasOwn(dependencies, id)) throw new Error(`Missing fixture dependency: ${id}`);
            return dependencies[id];
          },
          module,
          module.exports,
        );
        return module.exports;
      };
      const base = load(sources.base, {
        inversify: decorators,
        "@lumino/widgets": d.widgets,
        "@lumino/messaging": d.messaging,
        "../../common": common,
        "../keyboard/keys": d.keys,
        "perfect-scrollbar": {},
      });
      const options = load(sources.options, {
        "@theia/core/lib/browser": base,
        "@theia/core/lib/common/uri": { default: d.URI },
      });
      const dependencies = {
        xterm: d.terminal,
        "xterm-addon-fit": d.fit,
        "xterm-addon-webgl": d.webgl,
        "@theia/core/shared/inversify": decorators,
        "@theia/core": common,
        "@theia/core/lib/browser": browser,
        "@theia/core/lib/common": {},
        "@theia/workspace/lib/browser": {},
        "../common/shell-terminal-protocol": {},
        "../common/terminal-protocol": {},
        "../common/base-terminal-protocol": { IBaseTerminalServer: { validateId: (id) => id >= 0 } },
        "../common/terminal-watcher": {},
        "./base/terminal-widget": options,
        "@theia/core/lib/common/promise-util": d.promises,
        "../common/terminal-preferences": {},
        "@theia/core/lib/common/uri": { default: d.URI },
        "./base/terminal-service": {},
        "./search/terminal-search-widget": {},
        "./terminal-copy-on-selection-handler": {},
        "./terminal-theme-service": {},
        "@theia/process/lib/common/shell-command-builder": {},
        "@theia/core/lib/browser/keys": d.keys,
        "@theia/core/lib/common/nls": { nls: { localizeByDefault: (text) => text } },
        "./terminal-frontend-contribution": {},
        "p-debounce": d.debounce,
        "@theia/core/lib/common/markdown-rendering/markdown-string": {},
        "@theia/core/lib/browser/markdown-rendering/markdown-renderer": {},
        "@theia/core/lib/browser/messaging/service-connection-provider": {},
        "@theia/core/lib/browser/color-registry": {},
        "@theia/core/lib/browser/context-key-service": {},
        "../common/shell-type": {},
        "./terminal-command-history": {},
      };
      const terminal = load(sources.terminal, dependencies);
      const { PersistentTerminalWidget } = load(sources.persistent, {
        "@theia/core/shared/inversify": decorators,
        "@theia/terminal/lib/browser/terminal-widget-impl": terminal,
      });
      const widget = new PersistentTerminalWidget();
      const event = () => ({ dispose() {} });
      const values = {
        "terminal.integrated.fontFamily": "monospace",
        "terminal.integrated.fontSize": 13,
        "terminal.integrated.letterSpacing": 0,
        "terminal.integrated.lineHeight": 1,
        "terminal.integrated.scrollback": 1000,
        "terminal.integrated.cursorStyle": "block",
        "terminal.integrated.cursorWidth": 1,
        "terminal.integrated.cursorBlinking": false,
        "terminal.integrated.fastScrollSensitivity": 5,
        "terminal.integrated.drawBoldTextInBrightColors": true,
        "terminal.integrated.enableCommandHistory": false,
        "terminal.integrated.fontWeight": "normal",
        "terminal.integrated.fontWeightBold": "bold",
      };
      const resizes = [];
      Object.assign(widget, {
        _terminalDOMId: "fixture-terminal",
        options: persistent
          ? { title: "Fixture", kind: "ai1-tmux", ai1TmuxName: "ai1-1" }
          : { title: "Fixture" },
        preferences: { ...values, get: (name) => values[name], onPreferenceChanged: event },
        themeService: { theme: {}, onDidChange: event },
        contextKeyService: { createScoped: () => ({ createKey() {}, dispose() {} }) },
        terminalWatcher: { onTerminalError: event, onTerminalExit: event },
        shellTerminalServer: {
          onDidCloseConnection: event,
          resize: (id, cols, rows) => resizes.push({ id, cols, rows }),
        },
        terminalService: { getById: () => widget },
        terminalContributionProvider: { getContributions: () => [] },
        terminalSearchBoxFactory: () => new d.widgets.Widget(),
        setIconClass() {},
        initializeLinkHover() {},
        updateCommandHistoryConfig() {},
        updateCommandHistoryHandlers() {},
      });
      widget.init();
      widget._terminalId = 1;
      const panel = new d.widgets.DockPanel();
      panel.id = "fixture-panel";
      panel.addWidget(widget);
      d.widgets.Widget.attach(panel, document.body);
      window.addEventListener("resize", () => panel.update());
      globalThis.terminalFixture = { widget, panel, resizes };
    },
    { sources, persistent },
  );
  await page.waitForFunction(() => globalThis.terminalFixture.widget.termOpened);
}

export async function terminalSize(page) {
  return page.evaluate(() => {
    const { widget, resizes } = globalThis.terminalFixture;
    const screen = widget.node.querySelector(".xterm-screen");
    return {
      cols: widget.term.cols,
      rows: widget.term.rows,
      width: widget.node.clientWidth,
      height: widget.node.clientHeight,
      screenWidth: screen.clientWidth,
      screenHeight: screen.clientHeight,
      backend: resizes.at(-1),
      proposed: widget.fitAddon.proposeDimensions(),
      visible: widget.isVisible,
      attached: widget.isAttached,
      needsResize: widget.needsResize,
    };
  });
}
