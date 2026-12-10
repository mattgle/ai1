import { ConfirmDialog } from "@theia/core/lib/browser";
import { Message } from "@theia/core/shared/@lumino/messaging";
import { inject, injectable, postConstruct } from "@theia/core/shared/inversify";
import { TerminalWidgetOptions } from "@theia/terminal/lib/browser/base/terminal-widget";
import { TerminalWidgetImpl } from "@theia/terminal/lib/browser/terminal-widget-impl";
import { AgentsService } from "../common/agents-protocol";

export const SHELL_TERMINAL_KIND = "ai1-tmux";

export interface PersistentTerminalOptions extends TerminalWidgetOptions {
  ai1TmuxName: string;
  ai1AgentSessionId?: string;
}

@injectable()
export class PersistentTerminalWidget extends TerminalWidgetImpl {
  @inject(AgentsService)
  protected readonly agents!: AgentsService;

  protected keepSession = false;
  protected closePrompt = false;

  @postConstruct()
  protected override init(): void {
    super.init();
    // Replayed tmux startup queries must not send unsupported-mode replies into the running program.
    if (this.tmuxName) this.deviceStatusCodes.add("\x1b[?2026;0$y");
    this.toDispose.push(
      this.webglAddon.onContextLoss(() => {
        // xterm waits for GPU recovery before this event. Keep the terminal usable if it fails.
        this.webglAddon.dispose();
        this.term.refresh(0, this.term.rows - 1);
        this.needsResize = true;
        this.update();
      }),
    );
  }

  protected override customKeyHandler(event: KeyboardEvent): boolean {
    if (
      event.key === "Enter" &&
      event.shiftKey &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey &&
      !event.isComposing &&
      !this.term.options.disableStdin &&
      !this.isAttachedCloseListener
    ) {
      event.preventDefault();
      if (event.type === "keydown") this.sendText("\n");
      return false;
    }
    return super.customKeyHandler(event);
  }

  // Close All Tabs can bring its tabs back to the same shells, so it keeps
  // the session and does not ask.
  keepSessionOnClose(keep: boolean): void {
    this.keepSession = keep;
  }

  // Every tab close comes here. A window reload and a layout restore dispose
  // the widget directly, so they do not ask and they keep the session.
  protected override onCloseRequest(msg: Message): void {
    const name = this.tmuxName;
    if (!name || this.keepSession) {
      super.onCloseRequest(msg);
      return;
    }
    if (this.closePrompt) return;
    this.closePrompt = true;
    const close = (): void => super.onCloseRequest(msg);
    void new ConfirmDialog({
      title: "Close terminal",
      msg: `Close '${this.title.label}'? This ends its shell and each program that runs in it.`,
      ok: "Close",
    })
      .open()
      .then((confirmed) => {
        this.closePrompt = false;
        if (!confirmed || this.isDisposed) return;
        close();
        this.agents.endTmuxSession(name).catch((error) => {
          this.logger.warn(`Could not end the tmux session '${name}': ${String(error)}`);
        });
      });
  }

  get agentSessionId(): string | undefined {
    return (this.options as Partial<PersistentTerminalOptions>).ai1AgentSessionId;
  }

  unlinkAgentSession(): void {
    delete (this.options as Partial<PersistentTerminalOptions>).ai1AgentSessionId;
  }
  get tmuxName(): string | undefined {
    const name = (this.options as Partial<PersistentTerminalOptions>).ai1TmuxName;
    return this.kind === SHELL_TERMINAL_KIND && typeof name === "string" && /^ai1-\d+$/.test(name)
      ? name
      : undefined;
  }

  override storeState(): object {
    if (!this.tmuxName) {
      return super.storeState();
    }
    // Save the tmux identity, not a back-end process id from this app run.
    return { tmuxName: this.tmuxName, titleLabel: this.title.label, agentSessionId: this.agentSessionId };
  }

  override restoreState(oldState: object): void {
    if (!this.tmuxName) {
      super.restoreState(oldState);
      return;
    }
    const state = oldState as { tmuxName?: unknown; titleLabel?: unknown; agentSessionId?: unknown };
    if (state.tmuxName !== this.tmuxName) {
      this.dispose();
      return;
    }
    if (!this.restored) {
      if (typeof state.agentSessionId === "string" && /^[A-Za-z0-9._:-]+$/.test(state.agentSessionId)) {
        (this.options as Partial<PersistentTerminalOptions>).ai1AgentSessionId = state.agentSessionId;
      }
      this.restored = true;
      if (typeof state.titleLabel === "string") {
        this.title.label = state.titleLabel;
      }
      void this.start().catch((error) => {
        this.logger.warn(`Could not restore persistent terminal: ${String(error)}`);
        this.dispose();
      });
    }
  }
}
