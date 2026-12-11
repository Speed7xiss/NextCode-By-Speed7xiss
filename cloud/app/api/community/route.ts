import { NextResponse } from "next/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const INVITE_CODE = "zjfGphePaf"

export async function GET() {
  try {
    const response = await fetch(
      `https://discord.com/api/v10/invites/${INVITE_CODE}?with_counts=true&with_expiration=true`,
      { headers: { Accept: "application/json" }, next: { revalidate: 3600 } },
    )
    if (!response.ok) throw new Error("Discord invite metadata unavailable")
    const invite = await response.json()
    const guild = invite.guild
    if (!guild?.id || !guild?.name) throw new Error("Discord guild metadata missing")

    return NextResponse.json({
      name: guild.name,
      iconUrl: guild.icon
        ? `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.webp?size=256`
        : null,
      memberCount: invite.approximate_member_count ?? null,
      onlineCount: invite.approximate_presence_count ?? null,
      inviteUrl: `https://discord.gg/${INVITE_CODE}`,
    }, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } })
  } catch {
    return NextResponse.json({
      name: "Next Projects",
      iconUrl: null,
      memberCount: null,
      onlineCount: null,
      inviteUrl: `https://discord.gg/${INVITE_CODE}`,
    }, { headers: { "Cache-Control": "public, s-maxage=300" } })
  }
}
