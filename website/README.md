# NextCode official website

Static Portuguese-language product and community website.

## Local preview

Open `index.html` in a browser or serve this directory with any static HTTP server.

## Deployment

The Render static site publishes this directory directly. The update API remains separate at the existing Render service and is not replaced by this website.

## Release safety

The Windows installer button intentionally remains disabled until a real public installer artifact is published and its version, size, and SHA-256 are verified. Do not replace the disabled state with a guessed URL.

## Authentication

The account buttons link to the existing NextCode Cloud Discord authorization endpoint:
`https://nextcode-cloud.vercel.app/api/v1/auth/discord`

## Product requirements

Cloudflare WARP is a required dependency and is identified as such throughout the installation guide.
