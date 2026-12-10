import * as assert from "node:assert";
import { tmuxKillArgs, tmuxNewCommand } from "./tmux-runner";

describe("tmuxNewCommand", () => {
  it("includes -c <dir> when a directory is given", () => {
    assert.deepStrictEqual(tmuxNewCommand("ai1-1", "/repo"), {
      program: "tmux",
      args: [
        "-u",
        "new",
        "-A",
        "-s",
        "ai1-1",
        "-c",
        "/repo",
        ";",
        "set-option",
        "-t",
        "=ai1-1:",
        "mouse",
        "off",
      ],
    });
  });

  it("omits -c when there is no directory", () => {
    assert.deepStrictEqual(tmuxNewCommand("ai1-1"), {
      program: "tmux",
      args: ["-u", "new", "-A", "-s", "ai1-1", ";", "set-option", "-t", "=ai1-1:", "mouse", "off"],
    });
  });

  it("omits -c for an empty directory", () => {
    assert.deepStrictEqual(tmuxNewCommand("ai1-1", ""), {
      program: "tmux",
      args: ["-u", "new", "-A", "-s", "ai1-1", ";", "set-option", "-t", "=ai1-1:", "mouse", "off"],
    });
  });
});

describe("tmuxKillArgs", () => {
  it("targets the exact session name", () => {
    assert.deepStrictEqual(tmuxKillArgs("ai1-1"), ["kill-session", "-t", "=ai1-1"]);
  });
});
