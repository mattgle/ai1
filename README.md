<picture>
  <source media="(prefers-color-scheme: dark)" srcset="applications/electron/resources/branding/icon-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="applications/electron/resources/branding/icon-light.png">
  <img alt="AI1" src="applications/electron/resources/branding/icon-light.png" width="96">
</picture>

# AI1 — All In 1

**One desktop workspace for code, terminals, coding agents, and the browser.**

AI1 is an IDE for a folder that contains several Git repositories. Keep the
editor, repository changes, persistent shells, OpenCode sessions, and browser
tabs in one window. AI1 uses [Eclipse Theia](https://theia-ide.org/).

[Get AI1](#get-ai1) · [First steps](#first-steps) · [Shortcuts](#shortcuts) ·
[Reference](#reference) · [Contribute](#contribute) · [License](#license)

> **Development preview.** No signed or published release is available. Known
> critical dependency findings remain open. Do not treat this app as a
> hardened browser or IDE.

## What you can do

- **Work across repositories.** Browse files with Material icons and see changed
  files grouped by repository. Open a diff without switching projects.
- **Edit code.** Use TypeScript IntelliSense, ESLint, and bundled language
  extensions. Open SVG, PNG, and other common images in preview tabs.
- **Keep shells running.** Persistent terminals use tmux. Split the center area,
  resize panes, and restore the terminal layout when the app opens again.
- **Manage coding agents.** View OpenCode v2 sessions, open their terminals,
  rename sessions, and respond to requests for approval.
- **Test in the browser.** Use separate login profiles, local port links,
  responsive viewports, downloads, and history. An optional Playwright MCP
  connection gives an agent its own browser tab.

## Platform status

| Platform                           | Current state                                                                 |
| ---------------------------------- | ----------------------------------------------------------------------------- |
| macOS, Apple Silicon               | Local builds and Electron tests pass. CI builds an app that is not notarized. |
| Omarchy, Linux x64                 | Experimental. A tester reports that the CI build works on a native machine.   |
| Ubuntu under WSL2/WSLg, x64        | Build preparation only. No verified Linux package or runtime.                 |
| Native Windows and other platforms | No build or installation flow.                                                |

The Omarchy result is a first report. The detailed checks for the sandbox,
Wayland, the keyring, and package installation have no recorded result.

## Get AI1

There are two methods. A CI build is the fastest. A source build is the
verified method on macOS.

AI1 needs these tools on the machine at run time. It does not install them:

- **tmux**, for persistent terminals.
- **OpenCode v2**, for agent sessions. OpenCode v1 is not a replacement.
- **Node 24** on `PATH`, for the shells of agent sessions.
- **Git**.

### Download a CI build

Each merge into `main` builds the apps. The builds are workflow artifacts, not
a GitHub release. A download needs a GitHub login, and an artifact stays for
90 days.

1. Open the [Release workflow](https://github.com/mattgle/ai1/actions/workflows/release.yml).
2. Select the newest run with a green mark.
3. Download an artifact from the **Artifacts** section at the bottom of the page.

| Artifact                 | Platform             |
| ------------------------ | -------------------- |
| `ai1-linux-x64-unpacked` | Omarchy, Linux x64   |
| `ai1-mac-arm64`          | macOS, Apple Silicon |

**Linux.** The download is a zip file with one archive in it. Extract both, then
start the app with a workspace folder:

```sh
unzip ai1-linux-x64-unpacked.zip
tar -xzf ai1-*-linux-x64-unpacked.tar.gz
./linux-unpacked/ai1 ~/path/to/workspace
```

This build is not an installed package. It adds no launcher and no desktop
entry. Do not use `--no-sandbox`. If the app does not start without that flag,
report it as a bug.

**macOS.** The app has a local signature. It has no Apple Developer ID
signature and is not notarized, so macOS can refuse to open a downloaded copy.
A source build does not have this limit.

### Build from source on macOS

You need an Apple Silicon Mac, Node 24 with npm 11 or later, the Xcode command
line tools, and Python 3. The repository has an `.nvmrc` file for NVM users.

The first two commands create a checkout and enter it. The third selects the
system compiler for native modules. `npm ci` installs the locked dependencies.
The last command downloads the pinned extensions, builds the app, signs it
locally, and runs the packaged language checks:

```sh
git clone https://github.com/mattgle/ai1.git
cd ai1
export CC=/usr/bin/cc CXX=/usr/bin/c++
npm ci
bash scripts/package-mac.sh
```

The output is `applications/electron/dist/mac-arm64/AI1.app`. Open it from
Finder or with `open`. The script does not install the app.

- **Install to `/Applications`:** `bash scripts/package-mac.sh --install`
  replaces `/Applications/AI1.app`. Quit AI1 and back up an existing copy first.
- **Development app:** `npm run download:plugins`, `npm run build:production`,
  and `npm start` run the app from the checkout with no bundle.
- **The `ai1` command:** `node scripts/install-cli.mjs` installs a launcher in
  `~/.local/bin`, so `ai1 .` opens a folder from any terminal. See
  [the `ai1` command](#the-ai1-command-on-macos).

npm 12 uses the reviewed dependency script list in `package.json`. Do not
enable all install scripts to fix a blocked dependency.

### Build from source on Omarchy

Use the CI build if you only want to run the app. A source build is for
development on Linux. The flow ends at an unpacked app, not an installation.

Paste this text into an LLM that can read files and run commands on your
machine. You still approve each system change and the build:

```text
Help me build AI1 from https://github.com/mattgle/ai1 on this Omarchy machine.
Read README.md and scripts/setup-linux.sh first.
Inspect the distribution, CPU, user, Node/npm paths, and build prerequisites.
Use a fresh checkout under my Linux home directory. Ask before choosing its path.
Do not overwrite existing files or change system packages without my approval.
Explain each command before you run it.

Run bash scripts/setup-linux.sh --check before building.
If checks fail, explain the missing requirements and stop.
After I approve the build, run bash scripts/setup-linux.sh --build.
Do not change dependency pins, disable the sandbox, or use real app data for tests.
Do not claim Omarchy support from a successful build alone.
Report the output directory and the pending runtime checks.
```

A manual build needs these tools. The script checks them and installs none:

- Git and Linux Node 24 with npm 11 or later.
- Python 3, a C/C++ compiler, make, and pkg-config.
- The development files of libsecret, libx11, and libxkbfile. On Arch, these
  normally come from `base-devel`, `python`, `libsecret`, `libx11`, and `libxkbfile`.

Run `bash scripts/setup-linux.sh --check` first, then
`bash scripts/setup-linux.sh --build`. The output directory is
`applications/electron/dist/linux-unpacked`. The script does not use `sudo`,
install system packages, change Hyprland settings, or add a launcher. Use a
fresh checkout; it preserves existing `node_modules` directories.

Known fault: the build script runs the type check before it builds the
extensions, so it can stop at that step on a fresh checkout.

Omarchy uses Arch packages, not Ubuntu `apt` commands or `.deb` packages.

## First steps

1. Open a workspace folder that contains your repositories.
2. Press **⌘T** and select a folder. A persistent terminal opens.
3. Start your agent in the terminal. Or press **⌘⌃A**, select an OpenCode
   session with the arrow keys, and press **Enter**.
4. Press **⌘D** to split the terminal. Use **⌘⌃1** and **⌘⌃2** to select panels.
5. Press **⌘⌃C** to see the changed files of all repositories. Click a file
   for its diff.
6. Press **⌘⌃B** to open a browser tab and test your local application.

The **Welcome to AI1** tab shows this workflow with the keys of your platform.
Open it again with **Help → Welcome to AI1**.

**Terminals are persistent.** Each one is a tmux session that continues while
the window reloads or the app restarts. AI1 opens again only the terminals that
were open. When you close a terminal tab, AI1 asks first: **Enter** closes the
tab and ends its shell, and **Escape** keeps it.

## Shortcuts

These keys use Command on macOS. On Linux, the tab and new-terminal keys use
Control, panel selection uses Control+Alt, and Agents and Changes use
Control+Shift+A and Control+Shift+C.

| macOS shortcut | Action                                                       |
| -------------- | ------------------------------------------------------------ |
| ⌘T             | Pick a repository and open a center terminal from any panel. |
| ⌘D / ⌘⇧D       | Split the focused terminal right / down.                     |
| ⌘⌃1–⌘⌃9        | Focus a numbered center panel.                               |
| ⌘1–⌘9          | Focus a numbered tab inside the current center panel.        |
| ⌘⌃0            | Return to the last focused center panel.                     |
| ⌘⇧E            | Open and focus Explorer.                                     |
| Enter          | Rename the selected file or folder while Explorer has focus. |
| ⌘⌃A / ⌘⌃C      | Open and focus Agents / Changes.                             |
| ⌘⌃Enter        | Expand the focused terminal or file inside the center area.  |
| Control+Enter  | Zoom or restore the focused file editor.                     |
| ⌘B             | Hide or show Explorer.                                       |
| ⌘F             | Find text in the focused terminal or browser.                |
| ⌘K             | Clear the focused terminal display.                          |
| ⌘⌃B            | Open a new browser tab.                                      |
| ⌘⇧T            | Reopen a closed editor or browser tab.                       |
| ⌘⇧U            | Mark the selected center tab as unread, or remove the mark.  |
| ⌘P / ⌘⇧P       | Find a file / open the command palette.                      |
| ⌘⌥arrows       | Move between terminal panels (terminal focus only).          |
| ⌘⌃arrows       | Resize a terminal panel (terminal focus only).               |
| ⌘⇧Enter        | Toggle terminal zoom (terminal focus only).                  |
| Escape, Escape | Exit center zoom with two quick presses.                     |

The [reference](#reference) below describes panels and zoom,
terminals, Agents, Changes, Markdown preview, the browser, and the Playwright
MCP connection for agents.

## Reference

Keys in this reference use Command on macOS. On Linux, use Control in place of
Command, unless the text gives a different key. Linux key behavior has no
recorded native check yet.

### First start and example workflow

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

### Panels, tabs, and center zoom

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

#### Unread mark

Mark a center tab as unread when you must look at it again later. Press
**Cmd+Shift+U**, or use **Mark Tab as Unread** in the tab context menu or the
command palette. On Linux, the key is Control+Alt+U. The marked tab shows a
purple border, a dot, and a bold name. The mark applies to terminals, editors,
previews, and browser tabs.

The mark stays when you select the tab. To remove it, press the key again on
the selected tab, or use **Mark Tab as Read** in the context menu or the command
palette. Marks stay after a restart. The mark is separate from the agent
attention colors of terminal tabs. A tab with an agent color keeps that border
and shows only the dot and the bold name for the mark.

#### New window

**File → New Window** opens a window without a folder. On macOS, a secondary
click on the AI1 icon in the Dock also shows **New Window**. Use **Open Folder**
in that window to select its workspace.

### Terminals

#### Open a terminal

The new-terminal picker shows the workspace roots and all their direct child
folders. A folder does not need `.git`. Type a path such as `rainbow/` to list
its subfolders. Continue with `rainbow/re` to filter the list, or
`rainbow/registry/` to list the next level. The picker shows **Browsing subfolders…**
while it reads a folder. Use **Browse…** for another path. Canceling either picker
opens no terminal.

#### Persistent shells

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

#### Close and restore all tabs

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

#### Keys and appearance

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

#### Agent attention

Agent attention uses a thin blue border for working, amber for input, green for completion, and red for
supported failures. Hook setup is opt-in. AI1 does not change global agent settings.

### Agents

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

### Changes

Changes finds repositories at every folder level, including repositories inside
another repository. A group shows its workspace-relative path, such as
`rainbow/registry/project`. Discovery skips `.git`, `node_modules`, `dist`,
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

### Markdown preview

Markdown Open Preview and Open Preview to the Side keep a separate preview for
each file. Opening another Markdown file does not replace an existing preview.
Each preview updates when its file changes. Reopening the same file's preview
in the same preview pane selects its existing tab.

### Browser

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

### The `ai1` command on macOS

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

## Contribute

### Branches

The project uses a simplified Git Flow. `dev` is the default branch.

1. Start a `feat/...` or `fix/...` branch from `dev`.
2. Open a pull request to `dev`. The checks must pass before a merge.
3. A merge of `dev` into `main` is a release. Increase the version in
   `package.json` and `applications/electron/package.json` first. The pull
   request to `main` fails if that version has a release tag.

`dev` and `main` accept changes only through a pull request.

### Checks and builds

| Event                           | What runs                                                                               |
| ------------------------------- | --------------------------------------------------------------------------------------- |
| Pull request to `dev` or `main` | Lint, format check, type check, unit tests, script tests, and the Gitleaks secret scan. |
| Push to `dev`                   | The same checks.                                                                        |
| Push to `main`                  | The same checks, then the Linux x64 and macOS arm64 builds as workflow artifacts.       |

The release workflow publishes a GitHub release only when the distribution
notices have no unresolved entries and the Arch packaging passes. The notice
review is not complete, so no release is published yet. The end-to-end tests
do not run in CI. Run them on macOS before a change to terminals, the browser,
or the layout.

### Commands

| Command                       | Purpose                                                 |
| ----------------------------- | ------------------------------------------------------- |
| `npm ci`                      | Install locked project dependencies.                    |
| `npm run download:plugins`    | Download pinned extensions from Open VSX.               |
| `npm run build:production`    | Build the extensions and Electron app.                  |
| `npm start`                   | Start the development app.                              |
| `npm test`                    | Run workspace unit tests.                               |
| `npm run test:release-checks` | Test setup and release-check scripts.                   |
| `npm run test:e2e`            | Run Electron checks. macOS validation uses this suite.  |
| `npm run lint`                | Run ESLint.                                             |
| `npm run typecheck`           | Check TypeScript types.                                 |
| `npm run format:check`        | Check formatting.                                       |
| `npm run scan:secrets`        | Scan local Git history and source with Gitleaks 8.30.1. |

The secret scan requires an installed Gitleaks or a `GITLEAKS_BIN` path. It does
not install a scanner. Reports use full redaction and stay outside the repo.

The secret scan requires an installed Gitleaks or a `GITLEAKS_BIN` path. It does
not install a scanner. Reports use full redaction and stay outside the repo.
On a fresh checkout, build the extensions before `npm run typecheck`.

### Project layout

```text
applications/electron/  Electron app, build configuration, and branding
extensions/            Theia modules for agents, browser, changes, and layout
e2e/                   Isolated Electron test fixtures
scripts/               Build, source setup, and release checks
```

Theia packages and bundled extensions use pinned versions. Keep framework
versions aligned. Do not use `npm audit fix --force` to resolve release findings.

### Report a bug

Include the OS, CPU, Node and npm versions, the build or the artifact that you
use, and the steps to reproduce the fault. Remove credentials, browser data,
and private project paths from logs. Do not post secrets or sensitive
vulnerability details in a public issue.

## License

AI1's own code uses the [MIT license](LICENSE). Theia, Electron, bundled
extensions, icons, and other dependencies keep their own licenses and notices.
The notice review for binary distribution is not complete.
