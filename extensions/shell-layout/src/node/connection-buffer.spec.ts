import "reflect-metadata";
import * as assert from "node:assert/strict";
import { BasicChannel, ChannelMultiplexer } from "@theia/core/lib/common/message-rpc/channel";
import {
  Uint8ArrayReadBuffer,
  Uint8ArrayWriteBuffer,
} from "@theia/core/lib/common/message-rpc/uint8-array-message-buffer";
import { FramedSocketWriteBuffer } from "../common/framed-socket-write-buffer";
import type { WebSocket } from "@theia/core/lib/common/messaging/web-socket-channel";
import { SocketWriteBuffer } from "@theia/core/lib/common/messaging/socket-write-buffer";
import { Container } from "@theia/core/shared/inversify";
import preloadModule from "../browser/shell-layout-preload-module";
import backendModule from "./shell-layout-backend-module";

describe("Disconnected service messages", () => {
  for (const [name, module] of [
    ["preload", preloadModule],
    ["backend", backendModule],
  ] as const) {
    it(`keeps separate message queues for each ${name} connection`, () => {
      const container = new Container();
      container.bind(SocketWriteBuffer).toSelf();
      container.load(module);
      const first = container.get(SocketWriteBuffer);
      const second = container.get(SocketWriteBuffer);
      assert.ok(first instanceof FramedSocketWriteBuffer);
      assert.ok(second instanceof FramedSocketWriteBuffer);
      const messages: number[][] = [];
      const socket = { send: (data: Uint8Array) => messages.push([...data]) } as unknown as WebSocket;
      first.buffer(Uint8Array.of(1));
      second.buffer(Uint8Array.of(2));
      first.flush(socket);
      assert.deepEqual(messages, [[1]]);
      second.flush(socket);
      assert.deepEqual(messages, [[1], [2]]);
    });
  }
  it("opens every queued service channel after reconnect", async () => {
    const queue = new FramedSocketWriteBuffer();
    const sender = new BasicChannel(() => {
      const buffer = new Uint8ArrayWriteBuffer();
      buffer.onCommit((data) => queue.buffer(data));
      return buffer;
    });
    const receiver = new BasicChannel(() => {
      const buffer = new Uint8ArrayWriteBuffer();
      buffer.onCommit((data) => sender.onMessageEmitter.fire(() => new Uint8ArrayReadBuffer(data)));
      return buffer;
    });
    const sending = new ChannelMultiplexer(sender);
    const receiving = new ChannelMultiplexer(receiver);
    const channels: string[] = [];
    receiving.onDidOpenChannel(({ id }) => channels.push(id));
    const opened = [sending.open("/terminal"), sending.open("/editor")];
    queue.flush({
      send: (data: Uint8Array) => receiver.onMessageEmitter.fire(() => new Uint8ArrayReadBuffer(data)),
    } as WebSocket);
    assert.deepEqual(channels, ["/terminal", "/editor"]);
    await Promise.all(opened);
    sending.dispose();
    receiving.dispose();
    sender.close();
    receiver.close();
  });

  it("keeps message boundaries and ordering across repeated disconnects", () => {
    const queue = new FramedSocketWriteBuffer();
    const messages: number[][] = [];
    const socket = { send: (data: Uint8Array) => messages.push([...data]) } as unknown as WebSocket;
    queue.buffer(Uint8Array.of(1, 2));
    queue.buffer(Uint8Array.of(3));
    queue.flush(socket);
    queue.buffer(Uint8Array.of(4, 5, 6));
    queue.flush(socket);
    queue.flush(socket);
    assert.deepEqual(messages, [[1, 2], [3], [4, 5, 6]]);
  });

  it("rejects overflow without damaging accepted messages and frees capacity after drain", () => {
    class SmallBuffer extends FramedSocketWriteBuffer {
      protected override get maxBufferSize(): number {
        return 4;
      }
    }
    const queue = new SmallBuffer();
    const messages: number[][] = [];
    const socket = { send: (data: Uint8Array) => messages.push([...data]) } as unknown as WebSocket;
    queue.buffer(Uint8Array.of(1, 2, 3));
    assert.throws(() => queue.buffer(Uint8Array.of(4, 5)), /Max disconnected buffer size/);
    queue.buffer(Uint8Array.of(6));
    queue.flush(socket);
    queue.buffer(Uint8Array.of(7, 8, 9, 10));
    queue.drain();
    queue.buffer(Uint8Array.of(11, 12, 13, 14));
    queue.flush(socket);
    assert.deepEqual(messages, [[1, 2, 3], [6], [11, 12, 13, 14]]);
  });
});
