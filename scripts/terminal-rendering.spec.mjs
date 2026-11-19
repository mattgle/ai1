import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "@playwright/test";
import { prepareTerminalFixture, terminalSize } from "./fixtures/terminal-rendering.mjs";

let browser;
before(async () => {
  browser = await chromium.launch({ headless: true, args: ["--enable-unsafe-swiftshader"] });
});
after(async () => {
  await browser?.close();
});

async function expectFitted(page, width, height) {
  try {
    await page.waitForFunction(
      ({ width, height }) => {
        const { widget, resizes } = globalThis.terminalFixture;
        const proposed = widget.fitAddon.proposeDimensions();
        const backend = resizes.at(-1);
        return (
          widget.node.clientWidth === width &&
          widget.node.clientHeight === height &&
          proposed &&
          backend?.cols === proposed.cols &&
          backend?.rows === proposed.rows - 1
        );
      },
      { width, height },
      { timeout: 3000 },
    );
  } catch {
    assert.fail(JSON.stringify(await terminalSize(page)));
  }
  const size = await terminalSize(page);
  assert.ok(size.width - size.screenWidth < 30, JSON.stringify(size));
  assert.equal(size.backend.cols, size.cols);
  assert.equal(size.backend.rows, size.rows);
}

test("the terminal and backend follow repeated window resizes", async (t) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 2 });
  t.after(() => page.close());
  page.on("pageerror", (error) => t.diagnostic(String(error)));
  await prepareTerminalFixture(page);
  for (const [width, height] of [
    [900, 700],
    [1500, 900],
    [700, 500],
    [1200, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await expectFitted(page, width, height);
  }
});

for (const persistent of [true, false]) {
  test(`mode-query replies are ${persistent ? "filtered for tmux replay" : "sent in ordinary terminals"}`, async (t) => {
    const page = await browser.newPage();
    t.after(() => page.close());
    await prepareTerminalFixture(page, persistent);
    await page.evaluate(async () => {
      const { widget } = globalThis.terminalFixture;
      const sent = [];
      globalThis.programInput = sent;
      let receive;
      widget.connectionProvider = {
        listen: (_path, connected) =>
          connected(_path, {
            onMessage: (handler) => (receive = handler),
            onClose: () => {},
            getWriteBuffer: () => ({
              writeString: (text) => ({ commit: () => sent.push(text) }),
            }),
          }),
      };
      widget.connectTerminalProcess();
      for (let replay = 0; replay < 2; replay++) {
        receive(() => ({ readString: () => "\x1b[?2026$p" }));
        await new Promise((resolve) => widget.term.write("", resolve));
      }
      widget.term.focus();
    });
    await page.keyboard.type("awake");
    assert.equal(
      await page.evaluate(() => globalThis.programInput.join("")),
      persistent ? "awake" : "\x1b[?2026;0$y\x1b[?2026;0$yawake",
    );
  });
}

for (const hidden of [false, true]) {
  test(
    `the ${hidden ? "hidden" : "visible"} terminal replaces a graphics context that does not recover`,
    { timeout: 15000 },
    async (t) => {
      const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
      t.after(() => page.close());
      await prepareTerminalFixture(page);
      await expectFitted(page, 900, 700);
      await page.evaluate(async (hidden) => {
        const { widget } = globalThis.terminalFixture;
        globalThis.originalTerminal = widget.term;
        globalThis.typedText = "";
        widget.term.onData((text) => (globalThis.typedText += text));
        await new Promise((resolve) => widget.term.write("before loss\r\n", resolve));
        const gl = [...widget.node.querySelectorAll("canvas")]
          .map((canvas) => canvas.getContext("webgl2"))
          .find(Boolean);
        const loss = gl.getExtension("WEBGL_lose_context");
        if (!loss) throw new Error("The fixture requires WebGL context-loss support.");
        if (hidden) widget.hide();
        loss.loseContext();
        await new Promise((resolve) => widget.webglAddon.onContextLoss(resolve));
        await new Promise((resolve) => widget.term.write("after loss\r\n", resolve));
      }, hidden);
      if (hidden) {
        await page.setViewportSize({ width: 1200, height: 800 });
        await page.evaluate(() => globalThis.terminalFixture.widget.show());
      }
      await page.waitForFunction(
        () =>
          globalThis.terminalFixture.widget.node
            .querySelector(".xterm-rows")
            ?.innerText.includes("after loss"),
        undefined,
        { timeout: 5000 },
      );
      assert.match(await page.locator(".xterm-rows").innerText(), /before loss[\s\S]*after loss/);
      await page.setViewportSize({ width: 1200, height: 800 });
      await expectFitted(page, 1200, 800);
      await page.evaluate(() => globalThis.terminalFixture.widget.term.focus());
      await page.keyboard.type("still usable");
      assert.equal(await page.evaluate(() => globalThis.typedText), "still usable");
      assert.equal(
        await page.evaluate(() => globalThis.originalTerminal === globalThis.terminalFixture.widget.term),
        true,
      );
    },
  );
}

test("a graphics context that recovers keeps the WebGL renderer", { timeout: 15000 }, async (t) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  t.after(() => page.close());
  await prepareTerminalFixture(page);
  await expectFitted(page, 900, 700);
  await page.evaluate(async () => {
    const { widget } = globalThis.terminalFixture;
    const canvas = [...widget.node.querySelectorAll("canvas")].find((node) => node.getContext("webgl2"));
    const gl = canvas.getContext("webgl2");
    const loss = gl.getExtension("WEBGL_lose_context");
    const lost = new Promise((resolve) =>
      canvas.addEventListener("webglcontextlost", resolve, { once: true }),
    );
    const restored = new Promise((resolve) =>
      canvas.addEventListener("webglcontextrestored", resolve, { once: true }),
    );
    loss.loseContext();
    await lost;
    await new Promise((resolve) => globalThis.requestAnimationFrame(resolve));
    loss.restoreContext();
    await restored;
    await new Promise((resolve) => widget.term.write("restored\r\n", resolve));
    globalThis.contextRestored = !gl.isContextLost();
  });
  assert.equal(await page.evaluate(() => globalThis.contextRestored), true);
  assert.equal(await page.locator(".xterm-rows").count(), 0);
  await page.setViewportSize({ width: 1200, height: 800 });
  await expectFitted(page, 1200, 800);
});
