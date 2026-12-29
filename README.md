<p align="center">
  <picture>
    <source srcset=".github/assets/logo-ornate-dark.svg" media="(prefers-color-scheme: dark)">
    <source srcset=".github/assets/logo-ornate-light.svg" media="(prefers-color-scheme: light)">
    <img src=".github/assets/logo-ornate-light.svg" alt="QuantumCode logo" height="56">
  </picture>
</p>
<p align="center">The open source AI coding agent, rebranded as QuantumCode.</p>

---

### Prerequisites

- **[Bun](https://bun.sh/)** (`1.4.x` or later)
- **Git**
- **Rust toolchain** *(optional, only needed for the native Desktop app in `packages/desktop`)*

### Run from Scratch

#### 1. Clone and install dependencies

```bash
git clone <your-repo-url> QuantumCode
cd QuantumCode
bun install
```

#### 2. Run the CLI / TUI

```bash
# Start QuantumCode directly from source
bun run dev

# Start in a specific project directory
bun run dev /path/to/your/project

# Run with a one-off prompt
bun run dev run "Explain this repository"
```

To test the TUI against an already-running background server and live sessions:

```bash
bun run dev:live
# or target a directory:
bun run dev:live /path/to/your/project
```

#### 3. Run the Web UI (dev mode)

```bash
bun run dev:vite
```

#### 4. Run the Native Desktop App *(optional)*

Requires Rust. Always run Cargo commands from inside `packages/desktop`:

```bash
cd packages/desktop
cargo run -p opencode-desktop
```

Or from the repository root:

```bash
bun run dev:desktop
```

#### 5. Run the Docs Site *(optional)*

```bash
bun run dev:site
```

#### 6. Build the CLI

```bash
# Headless CLI build (skips embedding the Rune Web UI bundle)
cd packages/cli
bun run build --skip-web-ui
```

To build the CLI with the embedded Web UI bundle, build `packages/desktop` web assets first:

```bash
cd packages/desktop && pwsh scripts/web.ps1 -NoServe
cd ../cli && bun run build
```

### Verification & Checks

```bash
# Full repository lint and typecheck
bun run check

# Typecheck a single package during development
cd packages/core && bun run typecheck
cd packages/tui && bun run typecheck
cd packages/cli && bun run typecheck
cd packages/ui && bun run typecheck
```

> **Note:** Unit tests must be run from inside the specific package directory (e.g. `cd packages/core && bun test`), not from the repository root.

### Configuration & Environment Variables

QuantumCode supports both the new `QuantumCode` names and legacy `OpenCode` fallbacks so existing setups keep working:

| Setting | Primary | Legacy Fallback |
| --- | --- | --- |
| Project config dir | `.quantumcode/` | `.opencode/` |
| Project config file | `quantumcode.json` / `quantumcode.jsonc` | `opencode.json` / `opencode.jsonc` |
| CLI binary name | `quantumcode` | `opencode` |
| Environment variables | `QUANTUMCODE_*` | `OPENCODE_*` |

Example:

```bash
QUANTUMCODE_CONFIG_DIR=/path/to/config bun run dev
```

### Agents

QuantumCode includes two built-in agents you can switch between with the `Tab` key:

- **build**: Default full-access agent for development work.
- **plan**: Read-only agent for analysis and code exploration (denies edits by default and asks before running shell commands).

It also includes a **general** subagent for complex searches and multi-step tasks, which you can invoke with `@general` in messages.

### Repository Structure

| Path | Description |
| --- | --- |
| `packages/cli` | CLI entrypoint, commands, ACP integration, and server launcher |
| `packages/tui` | Terminal UI (logo, dialogs, session views, keybindings) |
| `packages/core` | Core runtime, config discovery, session engine, and plugins |
| `packages/server` | HTTP/WebSocket API server |
| `packages/ui` | Shared UI components, web icons, and favicons |
| `packages/desktop` | Native Rust/Rune desktop and WebGPU browser app |
| `services/site` | Documentation site |

### Contributing

Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before submitting a pull request.

### Attribution

QuantumCode is rebranded from [OpenCode](https://opencode.ai) (`anomalyco/opencode`).
