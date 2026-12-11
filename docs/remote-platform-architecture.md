# NextCode Remote Platform — Architecture

## Product goal
Deliver one NextCode account and project system across Windows desktop, CLI, Discord and a responsive web app. Desktop and CLI remain separate executables but call the same local NextCode runtime. The web app is a first-class client and must expose the same core workflows as desktop, adapted to mobile layouts.

## Components
- **NextCode Core**: existing OpenCode engine, provider/model selection, sessions, tools, Skills and SubAgents. It remains the execution engine; do not fork agent logic for Discord or web.
- **Local NextCode Agent**: authenticated outbound connection from the user's machine to the remote control service. It registers a device, receives only jobs assigned to that user's profile, executes them through Core in a selected workspace, streams progress and uploads artifacts.
- **Remote Control API**: account/profile/device/project/job metadata, OAuth callbacks, job queue, event stream, artifact metadata and access control.
- **Web App**: responsive desktop/mobile web client. Reuse the existing app UI and API client where possible; do not build a reduced mobile-only dashboard.
- **Discord Adapter**: receives commands/interactions, authorizes the Discord account against the linked NextCode account, creates jobs and sends completion messages with source/code attachments.
- **Desktop and CLI**: both authenticate to the same account and manage the same profile, projects, devices and jobs. Desktop adds visual management; CLI exposes equivalent commands.

## Identity and authorization
1. Sign in with Discord OAuth2 Authorization Code flow. Validate state, exact redirect URI and required scopes. Never request a Discord password.
2. Store Discord user ID as the stable external identity; usernames and display names are mutable.
3. Create a NextCode account and one or more profiles. Every project, device, bot connection, job, event and artifact is scoped to an account/profile ID.
4. Use short-lived access sessions and rotating refresh sessions. Store only hashed refresh tokens; revoke sessions on logout, session reset or device removal.
5. Bot commands require both a linked Discord identity and an allowlisted guild/channel policy. Never trust a username supplied in a command.
6. Remote actions that can delete files, overwrite a project, expose a workspace, or change credentials require explicit confirmation and an audit event.

## Discord bot model — platform constraint
Discord does not provide a public API for an ordinary user to programmatically create new bot applications/bot accounts on demand. The recommended initial model is one official NextCode bot, with a separate logical bot/agent identity and configuration per NextCode profile (profile-specific commands, project scope, permissions and delivery). This gives each profile isolated behavior without asking every user to create a Discord application.
If true separate Discord bot accounts per profile are required, the owner of each bot must create its Discord application in the Discord Developer Portal and explicitly configure its bot token. Tokens must be encrypted at rest, never sent to desktop/web clients, and revocable. Do not claim NextCode can silently create bot accounts.

## Project/job lifecycle
- A profile owns projects; a project is a workspace reference on a paired device or a managed remote workspace.
- A job request includes profile, project, prompt, requested output mode (project ZIP or single file), language hint, and an idempotency key.
- The local agent validates that the requested project path is inside an explicitly approved workspace. It must not accept arbitrary filesystem paths from Discord.
- Execute through the existing Core/agent runtime, with resource/time limits and an isolated worktree or sandbox where supported.
- Stream queued/running/needs-confirmation/completed/failed/cancelled status to web and Discord.
- On successful project completion, create a ZIP containing project files while excluding secrets, .env files, credentials, caches, build artifacts and configured ignored paths. Scan and enforce archive size limits before upload.
- For a single-code request, return the requested source file as a Discord attachment and a syntax-highlighted code block in the web app. Validate the language against an allowlist and map common aliases to extensions.
- Initial language identifiers: Rust, JavaScript, TypeScript, Python, Java, C#, C, C++, H and HPP. The language hint controls output format; it does not promise a compiler/runtime is installed.
- Artifact downloads use short-lived, single-purpose signed URLs and are authorized against the owning profile on every request.

## Remote connectivity and safety
- The local agent makes an outbound TLS connection; do not expose a user's machine by binding an unauthenticated service to 0.0.0.0.
- Device pairing uses a one-time code, expires quickly, and is approved in the signed-in web/desktop client.
- Each device has its own revocable credential. Support device listing, last-seen status and remote disconnect.
- Never execute arbitrary shell commands sent by Discord. Accept structured project tasks and run them through the existing agent workflow in a restricted workspace.
- Keep secrets in the OS credential store locally and a KMS-backed encrypted store on the service. Redact tokens and environment values from logs.
- Add per-account rate limits, job concurrency quotas, upload/download size limits, audit logs and abuse controls.
- Do not send project files to Discord until the owning user explicitly enables delivery for that profile/project.

## Web/mobile parity
The web app should reuse the existing @opencode/app UI and client wherever possible. Add a responsive layout and account-aware entry points rather than a separate feature-limited mobile app. Mobile requirements: sign-in, profile switching, project list/create, prompt/job composer, live output, sessions/history, model/provider selection, file/artifact viewer, ZIP download, device management, Discord connection and settings. Desktop browser layout should provide the same core feature set with wider navigation and panels.

## Suggested implementation phases
1. Identity + profile: Discord OAuth, account/profile schema, sessions, device pairing and revocation.
2. Remote agent + jobs: outbound device connection, queue, progress events, job cancellation, workspace approval and audit log.
3. Discord adapter: official bot, account linking, slash commands, profile/project selection, job status and artifact delivery.
4. Artifact pipeline: safe ZIP packaging, secret exclusion, signed downloads, single-file/code delivery and language mapping.
5. Web parity: responsive account/project/job screens using existing app components and shared API client.
6. Desktop/CLI integration: both executables use the same account/session/profile/device APIs and expose equivalent management commands.

## Acceptance criteria
- A user can sign in with Discord on desktop, CLI and web and sees the same account and profiles.
- A profile cannot read another profile's projects, jobs, artifacts, devices or bot configuration.
- A paired device can receive a project job without opening an inbound public port.
- Discord users not linked/authorized to the profile cannot create or inspect jobs.
- Project completion delivers a ZIP without secrets; single-file completion delivers the requested source format.
- The mobile web app can perform every core workflow available in desktop, with responsive navigation.
- Logout and device revocation invalidate active remote access.
- Tests cover OAuth state validation, authorization boundaries, cross-profile isolation, artifact filtering and job lifecycle.