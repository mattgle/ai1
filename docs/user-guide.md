# AI1 user guide

This guide describes how AI1 behaves in daily use. For installation, see the
[README](../README.md). The shortcut table in the README lists the main keys.

Keys in this guide use Command on macOS. On Linux, use Control in place of
Command, unless the text gives a different key. Linux key behavior has no
recorded native check yet.

## First start and example workflow

**Welcome to AI1** opens on the first start of an app profile. It does not open
for each new repository. Use **Help → Welcome to AI1** to reopen it.
Set `ai1.welcome.startup` to `firstStart` (default), `always`, or `never`.
The tab shows the platform's shortcuts and this example workflow:

1. Open a workspace folder. Press **Cmd+T** and select a folder for a terminal.
2. Start your agent in the terminal. Or focus Agents with **Cmd+Control+A**,
   select an OpenCode session with the arrow keys, and press **Enter**.
3. Press **Cmd+D** to split the terminal right. Use **Cmd+Control+1/2** to
   select panels. Use **Cmd+1/2** to select tabs inside a panel.
4. Focus Changes with **Cmd+Control+C**. Click a file row for its diff, or
   use **Open File** for the working file.
5. Control-click either action to inspect that view in center zoom. Press
   **Escape twice** to restore the splits.
6. Press **Cmd+Control+0** to return to the last center panel. Press
   **Cmd+Control+B** to open the browser and test your local application.

## Panels, tabs, and center zoom

Each visible split is a panel. Panel numbers go from left to right, then from
top to bottom. Hover a section icon to see its name and registered shortcut.
A four-panel grid uses 1 for top-left, 2 for top-right, 3 for
bottom-left, and 4 for bottom-right. Panel selection keeps its selected tab.
Tab numbers follow the tab order inside that panel. A missing panel or tab
causes no action. AI1 does not use Command+Shift+number for this navigation,
so the macOS screenshot shortcuts stay available.
The tab header stays visible during center zoom. Press Escape twice within
half a second, or press
Command+Control+Enter again to restore the split layout and panel sizes.
A single Escape stays with the focused control or terminal program. Menus,
search fields, and editor suggestions can use it. The second quick Escape
exits zoom instead of going to the terminal program.
Explorer, Agents, and Changes stay visible during center zoom.
On Linux, center zoom uses Control+Alt+Enter.
Control+Enter also toggles center zoom when a file editor or its Find box has
focus. It uses the physical Control key on macOS and Linux.
AI1 does not bind Command+Shift+W on macOS. Use the menu or the red close button
to close the window.
In Changes, Control-click a file row to open its diff in center zoom.
Control-click its Open File button to open the working file in center zoom.
In Explorer, Control-click a file to open it in the same center zoom view.
Folder clicks keep their normal tree behavior.
In Agents, use the arrow keys to select a session. Press Enter to open a new
session terminal in the last focused center panel.
Right-click a session to rename it, open its terminal, or delete it with confirmation.
Control-click zoom is an extra action, not a requirement. Open a file or diff
normally, then use **View → Zoom Center Panel** or the zoom shortcut. A normal
right-click keeps the context menu. Control-click uses AI1's zoom action instead
of the macOS context menu for files in Changes and Explorer.
Directional navigation stays terminal-only. Editors keep Cmd+Option+Up/Down
for multiple text cursors. AI1 does not capture Neovim's Control+W commands.

## Terminals

### Open a terminal

The new-terminal picker shows the workspace roots and all their direct child
folders. A folder does not need `.git`. Type a path such as `railgun/` to list
its subfolders. Continue with `railgun/re` to filter the list, or
`railgun/reloaded/` to list the next level. The picker shows **Browsing subfolders…**
while it reads a folder. Use **Browse…** for another path. Canceling either picker
opens no terminal.

### Persistent shells

Each terminal tab is a persistent shell in a tmux session named `ai1-<number>`.
The shell continues while the window reloads or the app restarts.

- **Start of the app or reload of the window:** AI1 opens only the terminals
  that were open, in their saved split layout. A terminal that you closed does
  not return.
- **Close of one terminal tab:** AI1 asks for confirmation. Press **Enter** to
  close the tab and end its shell and each program in it. Press **Escape** to
  keep the tab.
- **Close All Tabs:** AI1 does not ask, and the shells continue, so you can
  restore the tabs. If you do not restore them, the shells stay until you end
  them with `tmux kill-session -t <name>`. Use `tmux ls` to list them.
- **A shell that exits by itself**, for example after `exit`, closes its tab
  with no confirmation.

### Close and restore all tabs

On macOS, **Cmd+K, Cmd+W** closes all center tabs as one batch when focus is
outside a terminal.
**Cmd+Shift+T** restores that batch, including editors, browser tabs, and
persistent terminals. The original tab order and split groups return if no new
tabs are open. New tabs stay open if you create them before restore. Persistent
terminals reconnect to their existing shells. Closed batches stay in memory
until app exit. On other platforms, use **Ctrl** instead of **Cmd**.
In a terminal, **Cmd+K** clears the display and its local scrollback. It keeps
the shell running and preserves unfinished input. Other terminals stay unchanged.
Persistent terminals use tmux, which keeps its own history. You can also use
**Terminal: Clear** in the command palette.

### Keys and appearance

In the terminal, **Shift+Enter** sends the Ctrl+J newline key for OpenCode.
**Enter** keeps its normal submit behavior. OpenCode key settings stay unchanged.

Terminal defaults use the Ghostty 0x96f palette, a Nerd Font with system
fallbacks, 13-pixel text, and a block cursor. AI1 does not install fonts or read
Ghostty settings at runtime. Use normal terminal font preferences to adjust the
text size. `ai1.terminal.appearance` selects `ghostty` or the editor `theme`.
Use **Terminal: Appearance…** or the terminal toolbar gear to change font size,
font family, text weights, bold ANSI colors, and palette. These controls save to
the app profile. Restore terminal defaults removes only app-profile appearance
overrides. Workspace overrides stay in effect. Custom color overrides stay in
effect after a palette change.

The Ghostty palette does not make terminal text rendering identical. AI1 uses
xterm.js with WebGL. Ghostty uses a different renderer. Font size and bold-color
preferences also affect the result. AI1 uses normal font weight for ordinary
text. Use `terminal.integrated.fontSize`, `terminal.integrated.fontWeight`,
`terminal.integrated.fontWeightBold`, and
`terminal.integrated.drawBoldTextInBrightColors` to adjust the text.

### Agent attention

Agent attention uses a thin blue border for working, amber for input, green for completion, and red for
supported failures. Hook setup is opt-in. See [terminal attention](terminal-attention.md)
for setup and signal limits. AI1 does not change global agent settings.

## Agents

Agents marks sessions with a reported parent as **Sub-agent**.
Child sessions appear below their parent in the same directory group.
Click a session's chevron to expand or collapse its children. Click its card
to open the terminal. Chevron clicks only change the tree.
Hover over the badge to see the parent name.
Use **Select Parent Session** in the row menu to select the parent without
opening a terminal. If the parent is unavailable, the badge shows its ID and
the menu action stays disabled. Sessions without parent data stay unchanged.

Sessions opened from Agents run OpenCode inside a persistent shell in the
session directory. Control+C can exit OpenCode without closing the shell.
Selecting the same session again focuses its existing shell. It does not restart
OpenCode or interrupt another program. Session deletion and idle cleanup leave
these shells open. Persistent shells remain available after an app restart.

## Changes

Changes finds repositories at every folder level, including repositories inside
another repository. A group shows its workspace-relative path, such as
`railgun/reloaded/project`. Discovery skips `.git`, `node_modules`, `dist`,
`out`, `build`, and `coverage`. An explicitly opened workspace root is still
searched. Linked repositories remain supported. Discovery does not follow
linked container folders.

Use the **Changes settings** gear to set **Repository search depth** or
**Refresh mode**. Save a value for the **App profile** or **This workspace**.
A workspace value overrides the profile value. Select **Use app profile** to
remove that workspace override.

Depth `0` checks each workspace root itself. Depth `1` also checks its direct
children. **Custom depth…** accepts any non-negative whole number. **All levels**
is the default. The depth limits repository discovery, not files inside a
repository. The JSON preference is `ai1.changes.repositoryScanDepth`; `-1`
means all levels.

**Automatic** is the default refresh mode. Changes keeps its repository list
and checks only repositories affected by file events. File-event refresh pauses
while the view is hidden. **Manual** scans on workspace open and explicit actions,
not after file saves. Press **Refresh** for a full rescan, including newly added
repositories. A depth change also starts a full rescan. The JSON preference is
`ai1.changes.refreshMode`, with `automatic` and `manual` values.

Changes shows refresh progress, the last successful refresh time, and scan duration.
File events mark the result as possibly out of date until a scan succeeds.
A failed refresh keeps the last successful tree and shows an error.
To measure discovery and cached updates without changing files, build the Changes
extension and run `node scripts/benchmark-changes.mjs <workspace-folder> [depth]`.

## Markdown preview

Markdown Open Preview and Open Preview to the Side keep a separate preview for
each file. Opening another Markdown file does not replace an existing preview.
Each preview updates when its file changes. Reopening the same file's preview
in the same preview pane selects its existing tab.

## Browser

- Run **Browser: New Tab** from the command palette to open an address.
- Use **Browser: Manage Profiles** to keep separate logins and storage.
  The Agent profile starts with no logins.
- Open the **Ports** view to find local servers by repository.
- For Playwright MCP, enable `ai1.browser.agentAddress.enabled`. Run
  **Browser: Copy Playwright MCP Config** and add the result to your OpenCode
  config. The copied config contains a secret. Do not share or commit it.
- Use **Give this tab to the agent** to offer a browser tab to the next agent
  connection. Use **Browser: Cancel Give to Agent** to cancel the offer.
- Use **Browser: Set Viewport…**, **Browser: Show History**, and
  **View: Toggle Downloads** for page testing and browser history.

Each connected browser agent gets its own tab. On macOS, web links support
Command-click, browser find uses ⌘F/⌘G, and browser zoom uses ⌘+/⌘−/⌘0.
External cookie import and automatic tool updates are not available on Linux.
AI1 does not silently build or install its own updates.

## The `ai1` command on macOS

After building the macOS app, run this command from the checkout to install
`ai1` in `~/.local/bin`:

```sh
node scripts/install-cli.mjs
```

If that directory is not on `PATH`, the installer prints the line to add to
your shell configuration. It does not change the configuration itself. Then
use the command from any terminal directory:

```sh
ai1 .
ai1 src/app
ai1 "/absolute/path/with spaces"
```

Relative paths use the terminal's current directory. With no argument, `ai1`
opens that directory. AI1 opens a new workspace window and keeps existing
windows open. The command returns control to the terminal. It works when the
app is closed or already running. A missing path or a regular file gives an
error. Use `ai1 -- -folder` for a directory name that starts with a dash.

To select an installed app or another command directory, use:

```sh
node scripts/install-cli.mjs --app /Applications/AI1.app --bin "$HOME/.local/bin"
```

The command uses the selected app, this checkout, and the current Node
executable. Keep these paths available. If one moves, remove the installed
launcher and run the installer again. The installer preserves an existing
command that it does not recognize. To uninstall, remove only the generated
`ai1` file from the selected command directory.

This installer is for macOS. The experimental Arch package already provides
its own `ai1` launcher; native Linux behavior remains unverified.
