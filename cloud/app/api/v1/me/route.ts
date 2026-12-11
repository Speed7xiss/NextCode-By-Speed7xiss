import { NextResponse } from "next/server"
import { getSql } from "@/lib/db"
import { getSession } from "@/lib/session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET() {
  const session = await getSession()
  if (!session) return NextResponse.json({ authenticated: false }, { status: 401 })
  try {
    const sql = getSql()
    const rows = await sql`
      SELECT a.id, a.discord_user_id, a.discord_username, a.avatar_url,
        COALESCE(json_agg(json_build_object('id', p.id, 'name', p.name)) FILTER (WHERE p.id IS NOT NULL), '[]') AS profiles
      FROM accounts a LEFT JOIN profiles p ON p.account_id = a.id
      WHERE a.id = ${session.accountId}
      GROUP BY a.id
    `
    if (!rows[0]) return NextResponse.json({ authenticated: false }, { status: 401 })
    return NextResponse.json({ authenticated: true, account: rows[0] }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Account service unavailable." }, { status: 503 })
  }
}
