import { createCipheriv, randomBytes } from "node:crypto"
import { NextRequest, NextResponse } from "next/server"
import { getSql } from "@/lib/db"
import { getSession } from "@/lib/session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type Context = { params: Promise<{ profileId: string }> }

function encryptionKey() {
  const encoded = process.env.NEXTCODE_TOKEN_ENCRYPTION_KEY
  if (!encoded) throw new Error("Token encryption is not configured")
  const key = Buffer.from(encoded, "base64")
  if (key.length !== 32) throw new Error("Token encryption key must be 32 bytes")
  return key
}

async function ownsProfile(profileId: string, accountId: string) {
  const sql = getSql()
  const rows = await sql`SELECT id FROM profiles WHERE id = ${profileId} AND account_id = ${accountId}`
  return rows.length > 0
}

export async function GET(_request: NextRequest, context: Context) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { profileId } = await context.params
  try {
    if (!await ownsProfile(profileId, session.accountId)) return NextResponse.json({ error: "Profile not found." }, { status: 404 })
    const sql = getSql()
    const bots = await sql`
      SELECT id, bot_user_id, bot_username, token_hint, guild_id, default_channel_id, status, last_checked_at, created_at
      FROM discord_bot_connections WHERE profile_id = ${profileId} ORDER BY created_at DESC
    `
    return NextResponse.json({ bots }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Discord bot service unavailable." }, { status: 503 })
  }
}

export async function POST(request: NextRequest, context: Context) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { profileId } = await context.params
  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  const token = typeof body?.token === "string" ? body.token.trim() : ""
  const guildId = typeof body?.guildId === "string" ? body.guildId.trim() : ""
  const channelId = typeof body?.defaultChannelId === "string" ? body.defaultChannelId.trim() : ""
  const allowedUsers = Array.isArray(body?.allowedUserIds) ? body.allowedUserIds.filter((v): v is string => typeof v === "string" && /^\d{15,22}$/.test(v)).slice(0, 100) : []
  if (!token || token.length > 256 || !/^\d{15,22}$/.test(guildId) || !/^\d{15,22}$/.test(channelId)) {
    return NextResponse.json({ error: "Provide a valid bot token, guild ID and channel ID." }, { status: 400 })
  }

  try {
    if (!await ownsProfile(profileId, session.accountId)) return NextResponse.json({ error: "Profile not found." }, { status: 404 })
    const headers = { Authorization: `Bot ${token}` }
    const [botResponse, guildResponse, channelResponse] = await Promise.all([
      fetch("https://discord.com/api/v10/users/@me", { headers, cache: "no-store" }),
      fetch(`https://discord.com/api/v10/guilds/${guildId}`, { headers, cache: "no-store" }),
      fetch(`https://discord.com/api/v10/channels/${channelId}`, { headers, cache: "no-store" }),
    ])
    if (!botResponse.ok || !guildResponse.ok || !channelResponse.ok) {
      return NextResponse.json({ error: "Discord could not validate the bot, server or channel. Check the token and bot membership." }, { status: 422 })
    }
    const [bot, guild, channel] = await Promise.all([botResponse.json(), guildResponse.json(), channelResponse.json()]) as [
      { id: string; username: string; bot?: boolean },
      { id: string; name: string },
      { id: string; guild_id?: string; name?: string; type?: number }
    ]
    if (bot.bot !== true || channel.guild_id !== guild.id || guild.id !== guildId || channel.id !== channelId) {
      return NextResponse.json({ error: "The supplied bot, guild and channel do not match." }, { status: 422 })
    }

    const key = encryptionKey()
    const nonce = randomBytes(12)
    const cipher = createCipheriv("aes-256-gcm", key, nonce)
    const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final(), cipher.getAuthTag()])
    const sql = getSql()
    const rows = await sql`
      INSERT INTO discord_bot_connections
        (profile_id, bot_user_id, bot_username, token_hint, encrypted_token, token_nonce, guild_id, default_channel_id, allowed_user_ids, status, last_checked_at)
      VALUES
        (${profileId}, ${bot.id}, ${bot.username}, ${`••••${token.slice(-4)}`}, ${encrypted}, ${nonce}, ${guildId}, ${channelId}, ${allowedUsers}, 'validated', now())
      RETURNING id, bot_user_id, bot_username, token_hint, guild_id, default_channel_id, status, last_checked_at
    `
    return NextResponse.json({ bot: rows[0], guild: { id: guild.id, name: guild.name }, channel: { id: channel.id, name: channel.name ?? "" } }, { status: 201 })
  } catch {
    return NextResponse.json({ error: "Could not save bot connection. Check database and encryption configuration." }, { status: 503 })
  }
}
