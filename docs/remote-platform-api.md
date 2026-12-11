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
- POST /v1/discord/interactions — verify Discord Ed25519 request signature before parsing interaction.
- Commands: /link, /profile, /project, /build, /job status, /job cancel.
- All commands resolve the Discord user ID to an authorized account/profile and apply guild/channel policy.

## Local agent protocol
The agent authenticates using a per-device credential and opens an outbound TLS connection. The server may deliver only structured job envelopes assigned to that device/profile. The agent returns state changes, bounded log events and artifact uploads. No remote shell endpoint is part of this protocol.

## Language registry
Initial identifiers: rust, javascript, typescript, python, java, csharp, c, cpp, h, hpp. Keep the registry extensible; reject path traversal and unsafe filenames. A language identifier is an output-format request, not a guarantee that a compiler is available.