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
[User guide](docs/user-guide.md) · [Contribute](#contribute) · [License](#license)

> **Development preview.** No signed or published release is available. Known
> critical dependency findings remain open. Read the
> [release review](docs/public-release-review.md) before you build AI1 or
> install extensions. Do not treat this app as a hardened browser or IDE.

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
Wayland, the keyring, and package installation have no recorded result. See the
[Omarchy guide](docs/omarchy-setup.md) for that list.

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
  `~/.local/bin`, so `ai1 .` opens a folder from any terminal. See the
  [user guide](docs/user-guide.md#the-ai1-command-on-macos).

npm 12 uses the reviewed dependency script list in `package.json`. Do not
enable all install scripts to fix a blocked dependency.

### Build from source on Omarchy

Use the CI build if you only want to run the app. A source build is for
development on Linux. The flow ends at an unpacked app, not an installation.

Paste this text into an LLM that can read files and run commands on your
machine. You still approve each system change and the build:

```text
Help me build AI1 from https://github.com/mattgle/ai1 on this Omarchy machine.
Read README.md, docs/omarchy-setup.md, and scripts/setup-linux.sh first.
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

Known fault: the build script runs the type check before it builds the
extensions, so it can stop at that step on a fresh checkout.

For a manual build, see the [Omarchy guide](docs/omarchy-setup.md). The script
does not use `sudo`, install system packages, change Hyprland settings, or add
a launcher. Omarchy uses Arch packages, not Ubuntu `apt` commands or `.deb`
packages. For Ubuntu inside Windows, see the [WSL guide](docs/wsl-setup.md).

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
| ⌘P / ⌘⇧P       | Find a file / open the command palette.                      |
| ⌘⌥arrows       | Move between terminal panels (terminal focus only).          |
| ⌘⌃arrows       | Resize a terminal panel (terminal focus only).               |
| ⌘⇧Enter        | Toggle terminal zoom (terminal focus only).                  |
| Escape, Escape | Exit center zoom with two quick presses.                     |

The [user guide](docs/user-guide.md) describes panels and zoom, terminals,
Agents, Changes, Markdown preview, the browser, and the Playwright MCP
connection for agents.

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
docs/                  Product specifications, setup guides, and review records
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
See the [release review](docs/public-release-review.md) for the current license
and security checks. The notice review for binary distribution is not complete.
