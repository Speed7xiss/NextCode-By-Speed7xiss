# Remote Platform API Contract (Draft)

All routes are authenticated unless marked public. Every profile-scoped route must enforce ownership server-side; a profile ID in a URL is never proof of access.

## Authentication
- GET /v1/auth/discord — begin Discord OAuth2; create one-time state.
- GET /v1/auth/discord/callback — validate state and exchange code server-side.
- POST /v1/auth/refresh — rotate refresh session.
- POST /v1/auth/logout — revoke current session.
- GET /v1/me — current account and linked Discord identity.

## Profiles and devices
- GET|POST /v1/profiles
- GET|PATCH|DELETE /v1/profiles/:profileId
- POST /v1/profiles/:profileId/devices/pair-codes
- POST /v1/devices/pair
- GET /v1/profiles/:profileId/devices
- DELETE /v1/profiles/:profileId/devices/:deviceId

## User-owned Discord bot connections
- GET /v1/profiles/:profileId/discord-bots — list bot connections with masked token metadata only.
- POST /v1/profiles/:profileId/discord-bots — validate and register a bot token, guild ID, default channel ID, optional allowed user IDs and optional additional channel IDs.
- POST /v1/profiles/:profileId/discord-bots/:botId/validate — re-check token, guild membership, channel membership and permissions.
- PATCH /v1/profiles/:profileId/discord-bots/:botId — update guild/channel/allowlist configuration; never accept a token in a generic read/update response.
- PUT /v1/profiles/:profileId/discord-bots/:botId/token — explicitly replace token; encrypt before persistence and redact from all output.
- POST /v1/profiles/:profileId/discord-bots/:botId/disconnect — stop worker and disable the connection.
- DELETE /v1/profiles/:profileId/discord-bots/:botId — revoke and delete stored secret/configuration.
- GET /v1/profiles/:profileId/discord-bots/:botId/health — connection state, last successful check and non-secret permission diagnostics.

Bot registration request (send only over HTTPS):
    {
      "token": "user-supplied-discord-bot-token",
      "guildId": "discord-guild-id",
      "defaultChannelId": "discord-channel-id",
      "allowedUserIds": ["discord-user-id"],
      "allowedChannelIds": ["discord-channel-id"]
    }
The response must never include the token. Return bot ID, masked token hint, bot username/ID, guild/channel names and IDs, granted permissions, validation state and timestamps. Store the token encrypted with a KMS-managed key; never log request bodies for secret-bearing routes.

## Projects and jobs
- GET|POST /v1/profiles/:profileId/projects
- GET|PATCH|DELETE /v1/profiles/:profileId/projects/:projectId
- POST /v1/profiles/:profileId/jobs
- GET /v1/profiles/:profileId/jobs
- GET /v1/profiles/:profileId/jobs/:jobId
- POST /v1/profiles/:profileId/jobs/:jobId/cancel
- GET /v1/profiles/:profileId/jobs/:jobId/events — SSE or WebSocket stream.

Job request (project archive):
    {
      "projectId": "project-id",
      "prompt": "Build the requested feature",
      "output": { "kind": "project-zip" },
      "language": null,
      "idempotencyKey": "client-generated-unique-value"
    }

Single-file request:
    {
      "projectId": "project-id",
      "prompt": "Write a parser for this format",
      "output": { "kind": "single-file", "fileName": "parser.rs" },
      "language": "rust",
      "idempotencyKey": "client-generated-unique-value"
    }

## Artifacts
- GET /v1/profiles/:profileId/jobs/:jobId/artifacts
- POST /v1/profiles/:profileId/artifacts/:artifactId/download-url — return a short-lived authorized URL.
Artifact metadata includes name, media type, size, checksum, output kind and expiration. Do not expose storage bucket keys or permanent public URLs.

## Discord adapter
- Each bot connection runs under its owning profile and its own encrypted token.
- Verify Discord Ed25519 signatures for HTTP interactions. If using Gateway connections, validate gateway session ownership and never accept unsigned arbitrary webhook payloads.
- Commands: /link, /profile, /project, /build, /job status, /job cancel.
- Every command checks bot connection status, exact configured guild/channel policy, invoking Discord user allowlist, profile ownership and project authorization.
- Bot messages and artifact uploads use only the bot connection assigned to that profile; never fall back to another user's bot.
- Never expose tokens in command output, exception text, logs or telemetry.

## Local agent protocol
The agent authenticates using a per-device credential and opens an outbound TLS connection. The server may deliver only structured job envelopes assigned to that device/profile. The agent returns state changes, bounded log events and artifact uploads. No remote shell endpoint is part of this protocol.

## Language registry
Initial identifiers: rust, javascript, typescript, python, java, csharp, c, cpp, h, hpp. Keep the registry extensible; reject path traversal and unsafe filenames. A language identifier is an output-format request, not a guarantee that a compiler is available.
