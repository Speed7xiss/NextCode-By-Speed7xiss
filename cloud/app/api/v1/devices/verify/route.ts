import { NextRequest, NextResponse } from "next/server"
import { createHash } from "node:crypto"
import { getSql } from "@/lib/db"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token || token.length < 32 || token.length > 128) return NextResponse.json({ authenticated: false }, { status: 401 })
  const credentialHash = createHash("sha256").update(token).digest("hex")
  try {
    const sql = getSql()
    const rows = await sql`UPDATE devices d SET last_seen_at = now()
      FROM profiles p, accounts a
      WHERE d.credential_hash = ${credentialHash} AND d.revoked_at IS NULL
        AND d.profile_id = p.id AND p.account_id = a.id
      RETURNING d.id, d.name, p.id AS profile_id, a.id AS account_id, a.discord_user_id, a.discord_username`
    if (!rows.length) return NextResponse.json({ authenticated: false }, { status: 401 })
    return NextResponse.json({ authenticated: true, device: rows[0] }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Device verification unavailable." }, { status: 503 })
  }
}
