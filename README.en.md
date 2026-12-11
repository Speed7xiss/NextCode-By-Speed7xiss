# NextCode

NextCode is an AI-assisted development environment with Desktop and CLI applications, update services, and a Cloud dashboard.

## Start here
- [Architecture](docs/ARCHITECTURE.md)
- [Project map](docs/PROJECT_MAP.md)
- [Local development](docs/DEVELOPMENT.md)
- [Feature status](docs/FEATURES.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)

## Repository layout
```text
src/       Main Bun monorepo: engine, CLI, Desktop, Core, UI and AI packages
cloud/     Next.js dashboard and remote-control API
api/       Update manifest, handlers and download pages
setup/     Windows installer, updater and diagnostics
Skills/    Skills distributed with NextCode
SubAgents/ Subagent definitions
docs/      Central project documentation
```

The engine workspace lives in `src/`; run its commands from that directory. Cloud and update services are separate projects.

## Requirements
- Bun version declared in `src/package.json` for the engine.
- Node.js 22+ and npm for Cloud.
- Windows 10/11 for Windows installer scripts.
- Git.

## Develop the engine
```powershell
cd src
bun install
bun run dev
```

## Develop Cloud
```powershell
cd cloud
npm install
Copy-Item .env.example .env.local
npm run dev
```

Never commit real credentials. Do not move engine packages without checking workspace configuration, imports, build scripts and generated clients. A queued remote job does not prove a Desktop/CLI agent executed it. Tool confirmation is not a sandbox; use an isolated VM/container for untrusted projects.

Preserve third-party license notices. The engine license is in [src/LICENSE](src/LICENSE); it does not automatically license every file in this repository.
