import * as assert from "node:assert";
import { dockMenuTemplate } from "./dock-menu";

describe("dockMenuTemplate", () => {
  it("has one New Window item that opens a window on each click", () => {
    let opened = 0;
    const template = dockMenuTemplate(() => opened++);
    assert.deepStrictEqual(
      template.map((item) => item.label),
      ["New Window"],
    );
    const click = template[0].click as () => void;
    click();
    click();
    assert.strictEqual(opened, 2);
  });
});
