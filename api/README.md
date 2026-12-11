# NextCode release API (Cloudflare Workers + R2)

This is the production release-feed implementation. It separates the public
read API (Workers) from binary storage (R2). No always-on VPS is required.

## Current deployment state

- Worker: \`nextcode-update\`
- workers.dev hostname: \`nextcode-update.nextcode-speed7xiss.workers.dev\`
- Health route: \`/health\`
- Public release feed: \`/api/version\`
- R2 bucket: **not provisioned yet**. R2 is disabled for this Cloudflare account.
  The Worker intentionally returns HTTP 503 for release requests until the
  bucket and binding are enabled. Do not point public installers at it yet.
- The existing Render manifest remains the active installer/update endpoint
  until R2 is enabled and a real release artifact is uploaded.

## Enable R2 once in the Cloudflare dashboard

1. Open Cloudflare Dashboard > R2 Object Storage and enable R2 for the account.
2. Create a Standard bucket named \`nextcode-releases\`.
3. Bind that bucket to Worker \`nextcode-update\` with variable name \`RELEASES\`.
   Binding type: R2 bucket. Bucket: \`nextcode-releases\`.
4. Deploy the source in \`api/worker.js\` (or \`wrangler deploy\` from the repo
   root using \`wrangler.toml\`).
5. Confirm \`GET /health\` returns 200 and \`GET /api/version\` returns 404
   until the first release manifest is uploaded.

## Publish a release

Upload the built Windows engine as an R2 object, for example:

- \`releases/3.0.2/opencode-cli.exe\`
- \`latest.json\`

The \`latest.json\` object must use this shape:

\`\`\`json
{
  "version": "3.0.2",
  "channel": "prod",
  "engine": {
    "key": "releases/3.0.2/opencode-cli.exe",
    "sha256": "64 lowercase hexadecimal characters",
    "size": 264423936
  },
  "metadata": { "package": "@opencode/cli" },
  "app": null,
  "notes": "Release notes",
  "published_at": "2026-12-11T00:00:00Z"
}
\`\`\`

The Worker validates the manifest and constructs the public HTTPS download URL.
Artifacts are immutable-cacheable; \`latest.json\` is always no-store. The updater
checks HTTPS, version, declared size (when present), and SHA-256 before replacing
any local executable.

## Installer and updater

The Windows installer is \`setup/scripts/install.ps1\`. WARP is optional and is
not a NextCode prerequisite. The installer:
- validates package layout and HTTPS update URLs;
- downloads to a staging filename and verifies SHA-256 before moving the engine;
- checks/installs Microsoft WebView2;
- installs the global CLI, runs diagnostics, and authorizes Discord;
- runs a CLI version smoke test.

The updater is \`setup/scripts/autoupdate.ps1\`. It stages the binary, verifies
size/hash, creates rollback copies, swaps installed engine copies, and restores
the old files if a swap fails.

## Local validation

Use the manifest URL and artifact URL from the configured feed. Verify that:
- \`/health\` responds with 200;
- \`/api/version\` responds with a schema-valid manifest;
- the artifact responds with 200 and its byte count matches \`engine.size\`;
- SHA-256 computed locally matches \`engine.sha256\`;
- the Windows CI workflow builds Desktop + CLI and executes the CLI smoke test.
