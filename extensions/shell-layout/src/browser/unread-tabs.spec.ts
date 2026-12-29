import * as assert from "node:assert";
import { storedUnreadIds, unreadClass } from "./unread-tabs";

describe("unreadClass", () => {
  it("adds the mark and keeps other classes", () => {
    assert.strictEqual(unreadClass("ai1-attention-done", true), "ai1-attention-done ai1-tab-unread");
  });

  it("does not add the mark twice", () => {
    assert.strictEqual(unreadClass("ai1-tab-unread other", true), "other ai1-tab-unread");
  });

  it("removes the mark and keeps other classes", () => {
    assert.strictEqual(unreadClass("a ai1-tab-unread b", false), "a b");
  });

  it("gives an empty class for an unmarked tab without classes", () => {
    assert.strictEqual(unreadClass("", false), "");
  });
});

describe("storedUnreadIds", () => {
  it("keeps unique text IDs", () => {
    assert.deepStrictEqual(storedUnreadIds(["a", "b", "a"]), ["a", "b"]);
  });

  it("ignores values that are not text IDs", () => {
    assert.deepStrictEqual(storedUnreadIds(["a", 1, "", null, { id: "b" }]), ["a"]);
  });

  it("gives no IDs for data that is not a list", () => {
    assert.deepStrictEqual(storedUnreadIds(undefined), []);
    assert.deepStrictEqual(storedUnreadIds({ 0: "a" }), []);
  });
});
