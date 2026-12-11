import { NextRequest, NextResponse } from "next/server"
import { getSql } from "@/lib/db"
import { createSession } from "@/lib/session"

export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  const url = new URL(request.url)
  const code = url.searchParams.get("code")
  const state = url.searchParams.get("state")
  const savedState = request.cookies.get("nc_oauth_state")?.value
  const verifier = request.cookies.get("nc_oauth_verifier")?.value
  const base = process.env.NEXT_PUBLIC_APP_URL
  const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status })

  if (!code || !state || !savedState || state.length > 256 || state !== savedState || !verifier) return fail("OAuth state validation failed.")
  const clientId = process.env.DISCORD_CLIENT_ID
  const clientSecret = process.env.DISCORD_CLIENT_SECRET
  const redirectUri = process.env.DISCORD_REDIRECT_URI
  if (!clientId || !clientSecret || !redirectUri || !process.env.DATABASE_URL || !process.env.NEXTCODE_SESSION_SECRET) {
    return fail("Discord OAuth or database environment is not configured.", 503)
  }

  try {
    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    })
    const tokenResponse = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
    })
    if (!tokenResponse.ok) return fail("Discord rejected the OAuth authorization.", 401)
    const token = await tokenResponse.json() as { access_token?: string; token_type?: string }
    if (!token.access_token || token.token_type?.toLowerCase() !== "bearer") return fail("Invalid Discord token response.", 401)

    const userResponse = await fetch("https://discord.com/api/users/@me", {
      headers: { Authorization: `Bearer ${token.access_token}` },
      cache: "no-store",
    })
    if (!userResponse.ok) return fail("Could not retrieve the Discord account.", 401)
    const user = await userResponse.json() as { id: string; username: string; avatar?: string | null }
    if (!user.id || !user.username) return fail("Discord returned an incomplete user.", 401)

    const sql = getSql()
    const avatar = user.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png` : null
    const rows = await sql`
      INSERT INTO accounts (discord_user_id, discord_username, avatar_url)
      VALUES (${user.id}, ${user.username}, ${avatar})
      ON CONFLICT (discord_user_id) DO UPDATE SET
        discord_username = EXCLUDED.discord_username,
        avatar_url = EXCLUDED.avatar_url,
        updated_at = now()
      RETURNING id
    ` as Array<{ id: string }>
    const accountId = rows[0]?.id
    if (!accountId) return fail("Could not create the account.", 500)
    const profiles = await sql`SELECT id FROM profiles WHERE account_id = ${accountId} ORDER BY created_at LIMIT 1`
    if (profiles.length === 0) await sql`INSERT INTO profiles (account_id, name) VALUES (${accountId}, 'Pessoal')`

    const response = NextResponse.redirect(new URL("/?login=success", base || request.url))
    await createSession(accountId)
    response.cookies.delete("nc_oauth_state")
    response.cookies.delete("nc_oauth_verifier")
    return response
  } catch {
    return fail("Authentication could not be completed. Check server configuration.", 500)
  }
}
