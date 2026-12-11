import { NextRequest, NextResponse } from "next/server"
import { randomBytes, createHash } from "node:crypto"

export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  const clientId = process.env.DISCORD_CLIENT_ID
  const redirectUri = process.env.DISCORD_REDIRECT_URI
  if (!clientId || !redirectUri) {
    return NextResponse.json({ error: "Discord OAuth is not configured on this deployment." }, { status: 503 })
  }
  const state = randomBytes(32).toString("hex")
  const verifier = randomBytes(48).toString("base64url")
  const challenge = createHash("sha256").update(verifier).digest("base64url")
  const url = new URL("https://discord.com/oauth2/authorize")
  url.searchParams.set("client_id", clientId)
  url.searchParams.set("response_type", "code")
  url.searchParams.set("redirect_uri", redirectUri)
  url.searchParams.set("scope", "identify")
  url.searchParams.set("state", state)
  url.searchParams.set("code_challenge", challenge)
  url.searchParams.set("code_challenge_method", "S256")

  const response = NextResponse.redirect(url)
  const options = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: 600 }
  response.cookies.set("nc_oauth_state", state, options)
  response.cookies.set("nc_oauth_verifier", verifier, options)
  return response
}
