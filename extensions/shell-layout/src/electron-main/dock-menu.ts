import {
  ElectronMainApplication,
  ElectronMainApplicationContribution,
} from "@theia/core/lib/electron-main/electron-main-application";
import { injectable } from "@theia/core/shared/inversify";
import { app, Menu, MenuItemConstructorOptions } from "electron";

export function dockMenuTemplate(openWindow: () => void): MenuItemConstructorOptions[] {
  return [{ label: "New Window", click: () => openWindow() }];
}

// macOS shows this menu on a secondary click of the Dock icon. The new window
// has no workspace, as with File > New Window.
@injectable()
export class DockMenuContribution implements ElectronMainApplicationContribution {
  onStart(application: ElectronMainApplication): void {
    const openWindow = (): void => {
      application.openDefaultWindow().catch((error) => console.error("New Window fails to open.", error));
    };
    app.dock?.setMenu(Menu.buildFromTemplate(dockMenuTemplate(openWindow)));
  }
}
