import { MCPOAuthClientProviderFactory } from "@theia/ai-mcp/lib/node/mcp-oauth-client-provider-factory";
import { ConnectionContainerModule } from "@theia/core/lib/node/messaging/connection-container-module";
import { ContainerModule } from "@theia/core/shared/inversify";
import { SocketWriteBuffer } from "@theia/core/lib/common/messaging/socket-write-buffer";
import { FramedSocketWriteBuffer } from "../common/framed-socket-write-buffer";
import { GuardedMCPOAuthClientProviderFactory } from "./guarded-mcp-oauth-client-provider-factory";

const credentialGuardModule = ConnectionContainerModule.create(({ rebind }) => {
  // Replace the factory after Theia loads its connection bindings. Each window keeps its own delegate.
  rebind(MCPOAuthClientProviderFactory).to(GuardedMCPOAuthClientProviderFactory).inSingletonScope();
});

export default new ContainerModule((bind, _unbind, _isBound, rebind) => {
  rebind(SocketWriteBuffer).to(FramedSocketWriteBuffer);
  bind(ConnectionContainerModule).toConstantValue(credentialGuardModule);
});
