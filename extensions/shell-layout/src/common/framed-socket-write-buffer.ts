import { SocketWriteBuffer } from "@theia/core/lib/common/messaging/socket-write-buffer";
import type { WebSocket } from "@theia/core/lib/common/messaging/web-socket-channel";
import { injectable } from "@theia/core/shared/inversify";

@injectable()
export class FramedSocketWriteBuffer extends SocketWriteBuffer {
  protected messageLengths: number[] = [];

  override buffer(data: Uint8Array): void {
    super.buffer(data);
    this.messageLengths.push(data.byteLength);
  }

  override flush(socket: WebSocket): void {
    const buffer = this.disconnectedBuffer;
    if (!buffer) return;
    const lengths = this.messageLengths;
    this.drain();
    let offset = 0;
    for (const length of lengths) {
      // The receiver parses one message per socket event. Joining messages loses all but the first.
      socket.send(buffer.subarray(offset, offset + length));
      offset += length;
    }
  }

  override drain(): void {
    super.drain();
    this.bufferWritePosition = 0;
    this.messageLengths = [];
  }
}
