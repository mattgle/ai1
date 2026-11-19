import { SocketWriteBuffer } from "@theia/core/lib/common/messaging/socket-write-buffer";
import { ContainerModule } from "@theia/core/shared/inversify";
import { FramedSocketWriteBuffer } from "../common/framed-socket-write-buffer";

export default new ContainerModule((_bind, _unbind, _isBound, rebind) => {
  // The first backend connection starts during preload, before the regular frontend modules load.
  rebind(SocketWriteBuffer).to(FramedSocketWriteBuffer);
});
