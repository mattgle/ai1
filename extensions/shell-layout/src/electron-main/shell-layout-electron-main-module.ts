import { ElectronMainApplicationContribution } from "@theia/core/lib/electron-main/electron-main-application";
import { ContainerModule } from "@theia/core/shared/inversify";
import { BackgroundWindowContribution } from "./background-window";
import { DockMenuContribution } from "./dock-menu";

export default new ContainerModule((bind) => {
  bind(BackgroundWindowContribution).toSelf().inSingletonScope();
  bind(ElectronMainApplicationContribution).toService(BackgroundWindowContribution);
  bind(DockMenuContribution).toSelf().inSingletonScope();
  bind(ElectronMainApplicationContribution).toService(DockMenuContribution);
});
