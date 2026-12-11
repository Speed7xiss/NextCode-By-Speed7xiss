# NextCode — Agent Instructions

## Product architecture
- NextCode Desktop and NextCode CLI are separate executables backed by one shared engine.
- Keep provider, model, session, memory, tool and configuration behavior consistent between both entry points.
- Both clients require a valid Discord-linked NextCode Cloud device credential before starting the local engine.
- The Cloud device credential is shared at `~/.nextcode/device.json`; never print, log, commit or expose its token.
- Desktop owns its UI and lifecycle; CLI owns terminal interaction. Avoid duplicating agent execution logic.

## Development environment
- The workspace is under `src/` and uses Bun 1.4.4 workspaces.
- Run workspace commands from `src/` unless a script explicitly changes directories.
- CLI package: `src/packages/cli`.
- Desktop package: `src/packages/desktop`.
- Windows release build: run `build.bat` from the repository root.
- Keep generated output, downloaded model weights, credentials and local user data out of Git.

## Implementation rules
- Make the smallest scoped change that solves the reported problem.
- Preserve existing behavior unless the task explicitly changes it.
- Reuse existing Effect, Solid, Electron IPC, storage and state-machine patterns.
- Validate inputs at process and IPC boundaries; do not trust renderer or remote payloads.
- Keep secrets out of logs, error messages, telemetry and command output.
- Do not add unauthenticated remote execution, arbitrary remote shell access, or hidden account/usage-limit bypasses.
- Never overwrite a user's existing configuration without a targeted migration and a recoverable backup.
- Keep Desktop and CLI authentication, provider selection, sessions and memory interoperable.

## Verification
- For CLI changes, run the relevant tests in `packages/cli` and the CLI typecheck.
- For Desktop changes, run the touched tests in `packages/desktop` and the Desktop typecheck.
- For packaging changes, build the Windows CLI and Desktop artifacts and verify both executable outputs.
- Test first-run, already-authorized, revoked-device, offline-Cloud and cancellation paths.
- Do not claim a Windows build or end-to-end test passed unless it was actually executed on Windows.
- Document any test that could not run and the reason.

## Git workflow
- Work on the explicitly requested feature or reliability branch.
- Do not modify `main` unless the user explicitly asks.
- Keep commits focused and describe their user-visible effect.
