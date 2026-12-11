# Engine source

This directory contains the NextCode engine workspace, based on the upstream OpenCode monorepo. It is intentionally kept as its own workspace so Bun dependencies, package aliases, patches and build scripts remain consistent.

## Main packages

| Package | Responsibility |
|---|---|
| `packages/cli` | CLI entrypoint and local service lifecycle |
| `packages/desktop` | Electron desktop application |
| `packages/core` | Core runtime, tools, sessions and persistence |
| `packages/server` | HTTP server and runtime composition |
| `packages/app` | Shared web application UI |
| `packages/tui` | Terminal user interface |
| `packages/ai` | Model providers and protocol adapters |
| `packages/schema` | Shared data schemas |
| `packages/protocol` | Public API contracts |
| `packages/client` | Generated and maintained API clients |
| `packages/plugin` and `packages/plugins` | Plugin APIs and plugin implementations |
| `packages/util` | Shared utilities |

The full workspace list is declared in the root `package.json`.

## Install and run

Use the Bun version declared by `package.json`:

```powershell
bun install
bun run dev
```

Useful root scripts:

```powershell
bun run dev:desktop
bun run dev:web
bun run lint
bun run typecheck
bun run check
```

Run package-specific tests from the package directory. The root `test` script intentionally does not run a global test suite.

## Dependency boundaries

- Schema and Protocol define shared contracts.
- Core implements domain behavior.
- Server composes Core and Protocol.
- Client consumes public contracts; it must not depend on Server or Core at runtime.
- Desktop, CLI and UI consume package APIs rather than reaching into unrelated package internals.

When changing public Protocol or Server HTTP APIs, follow the client generation instructions in `AGENTS.md`. Never hand-edit generated client output.

## Upstream and attribution

This engine contains code derived from [OpenCode](https://github.com/anomalyco/opencode). Preserve its license and copyright notices in [LICENSE](LICENSE), plus the licenses of third-party dependencies. Keep NextCode-specific changes focused and document meaningful divergence from upstream.
