import {
  ApplicationShell,
  FrontendApplicationContribution,
  KeybindingContribution,
  StorageService,
  Widget,
} from "@theia/core/lib/browser";
import { KeybindingRegistry } from "@theia/core/lib/browser/keybinding";
import { SHELL_TABBAR_CONTEXT_MENU } from "@theia/core/lib/browser/shell/tab-bars";
import {
  CommandContribution,
  CommandRegistry,
  isOSX,
  MenuContribution,
  MenuModelRegistry,
} from "@theia/core/lib/common";
import { inject, injectable } from "@theia/core/shared/inversify";
import { storedUnreadIds, unreadClass } from "./unread-tabs";

const MARK_UNREAD = { id: "ai1.tabs.markUnread", label: "Mark Tab as Unread" };
const MARK_READ = { id: "ai1.tabs.markRead", label: "Mark Tab as Read" };
const STORAGE_KEY = "ai1.tabs.unread";

@injectable()
export class UnreadTabsContribution
  implements CommandContribution, MenuContribution, KeybindingContribution, FrontendApplicationContribution
{
  @inject(ApplicationShell)
  protected readonly shell!: ApplicationShell;

  @inject(StorageService)
  protected readonly storage!: StorageService;

  // Each value removes the listeners of its marked widget.
  protected readonly marks = new Map<Widget, () => void>();
  protected restored = false;
  protected stopped = false;

  registerCommands(commands: CommandRegistry): void {
    commands.registerCommand(MARK_UNREAD, {
      isEnabled: (event?: unknown) => this.canChange(event, false),
      isVisible: (event?: unknown) => this.canChange(event, false),
      execute: (event?: unknown) => {
        const widget = this.target(event);
        if (widget) this.mark(widget);
      },
    });
    commands.registerCommand(MARK_READ, {
      isEnabled: (event?: unknown) => this.canChange(event, true),
      isVisible: (event?: unknown) => this.canChange(event, true),
      execute: (event?: unknown) => {
        const widget = this.target(event);
        if (widget) this.unmark(widget);
      },
    });
  }

  registerMenus(menus: MenuModelRegistry): void {
    const group = [...SHELL_TABBAR_CONTEXT_MENU, "3_unread"];
    menus.registerMenuAction(group, { commandId: MARK_UNREAD.id, order: "0" });
    menus.registerMenuAction(group, { commandId: MARK_READ.id, order: "1" });
  }

  registerKeybindings(keybindings: KeybindingRegistry): void {
    // Control+Shift+U starts Unicode input on many Linux desktops.
    const keybinding = isOSX ? "meta+shift+u" : "ctrl+alt+u";
    // The two commands are never enabled together, so the key toggles the mark.
    keybindings.registerKeybindings(
      { command: MARK_UNREAD.id, keybinding },
      { command: MARK_READ.id, keybinding },
    );
  }

  async onDidInitializeLayout(): Promise<void> {
    const ids = new Set(storedUnreadIds(await this.storage.getData<unknown>(STORAGE_KEY)));
    for (const widget of this.shell.getWidgets("main")) {
      if (ids.has(widget.id)) this.mark(widget);
    }
    this.restored = true;
    this.save();
  }

  onStop(): void {
    this.stopped = true;
  }

  // The tab context menu supplies its mouse event. The palette and the key
  // supply nothing, and then the last active center tab is the target.
  protected target(event: unknown): Widget | undefined {
    const widget =
      event instanceof Event
        ? this.shell.findTargetedWidget(event)
        : this.shell.mainPanel.currentTitle?.owner;
    return widget && !widget.isDisposed && this.shell.getAreaFor(widget) === "main" ? widget : undefined;
  }

  protected canChange(event: unknown, marked: boolean): boolean {
    const widget = this.target(event);
    return !!widget && this.marks.has(widget) === marked;
  }

  protected mark(widget: Widget): void {
    if (this.marks.has(widget)) return;
    // Some widgets replace the full class text of their title.
    const apply = (): void => {
      const className = unreadClass(widget.title.className, true);
      if (className !== widget.title.className) widget.title.className = className;
    };
    const forget = (): void => {
      // At shutdown the stored marks must stay for the next start.
      if (!this.stopped) this.unmark(widget);
    };
    widget.title.changed.connect(apply);
    widget.disposed.connect(forget);
    this.marks.set(widget, () => {
      widget.title.changed.disconnect(apply);
      widget.disposed.disconnect(forget);
    });
    apply();
    this.save();
  }

  protected unmark(widget: Widget): void {
    const release = this.marks.get(widget);
    if (!release) return;
    release();
    this.marks.delete(widget);
    if (!widget.isDisposed) widget.title.className = unreadClass(widget.title.className, false);
    this.save();
  }

  protected save(): void {
    // A save before the restore would replace the marks of the last run.
    if (!this.restored || this.stopped) return;
    void this.storage.setData(
      STORAGE_KEY,
      Array.from(this.marks.keys(), (widget) => widget.id),
    );
  }
}
