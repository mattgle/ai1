import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, "..");
const filename = path.join(root, "extensions/agents/src/node/tmux-runner.ts");
const result = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
});
const module = { exports: {} };
runInNewContext(result.outputText, {
  module,
  exports: module.exports,
  require: (id) => (id === "../common/tmux-list" ? {} : require(id)),
});

for (const locale of [undefined, "C", "en_US.UTF-8"]) {
  for (const existing of [false, true]) {
    test(`tmux preserves accents and block characters with ${locale ?? "no locale"} on ${existing ? "reattach" : "creation"}`, () => {
      const command = module.exports.tmuxNewCommand("ai1-1");
      const run = spawnSync("python3", [path.join(root, "scripts/fixtures/terminal-utf8.py")], {
        input: JSON.stringify({ args: command.args, locale, existing }),
        encoding: "utf8",
        timeout: 20000,
      });
      assert.ifError(run.error);
      assert.equal(run.status, 0, run.stderr);
      const report = JSON.parse(run.stdout);
      const output = Buffer.from(report.output, "base64").toString("utf8");
      assert.ok(output.includes(report.sample), `The client must preserve: ${report.sample}`);
      assert.ok(output.includes(`INPUT:${report.sample}`), "Typed Unicode must return unchanged.");
      assert.equal(report.utf8, "1");
      assert.equal(report.mouse, "off", "AI1 must own text selection on creation and reattach.");
    });
  }
}
