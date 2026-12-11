# NextCode Cloud

Standalone responsive web control plane for NextCode Desktop, CLI and remote agents.

## Local development

```bash
cd cloud
npm install
npm run dev
```

The health endpoint is `GET /api/health`.

## Vercel

Create a Vercel project connected to this repository with Root Directory set to `cloud`, framework Next.js, Node.js 22. The app can build without credentials; integrations become active only after their environment variables are configured.

## Required integrations before enabling accounts

- Neon Postgres: set `DATABASE_URL` and apply `db/schema.sql`.
- Discord OAuth2 application: set `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, and exact callback URL `/api/v1/auth/discord/callback`.
- Generate `NEXTCODE_SESSION_SECRET` and `NEXTCODE_TOKEN_ENCRYPTION_KEY` using a secure secret manager. Never commit real values.
- Configure private artifact storage before enabling project ZIP uploads.

## Architecture

- `app/api`: versioned HTTP API.
- `db/schema.sql`: account/profile/device/project/job/bot/artifact schema.
- Desktop and CLI must use the same API contract and per-device credentials.
- Local agent connections must be outbound TLS only. Never expose an unauthenticated remote shell.
- Bot tokens must be encrypted at rest and never returned by read endpoints.

This folder is the cloud foundation, not a complete remote execution service yet. Do not advertise login, bot management, device pairing, job execution or downloads as active until their corresponding routes, workers, database migrations and integration tests exist.
