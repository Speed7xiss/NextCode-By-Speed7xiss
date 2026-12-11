import { NextRequest, NextResponse } from "next/server"
import { getSql } from "@/lib/db"
import { getSession } from "@/lib/session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: "Connect your Discord account first." }, { status: 401 })
  const body = await request.json().catch(() => ({})) as { userCode?: unknown }
  const userCode = typeof body.userCode === "string" ? body.userCode.trim().toUpperCase() : ""
  if (!/^[A-Z0-9]{5}-[A-Z0-9]{5}$/.test(userCode)) return NextResponse.json({ error: "Invalid device code." }, { status: 400 })
  try {
    const sql = getSql()
    const profiles = await sql`SELECT id FROM profiles WHERE account_id = ${session.accountId} ORDER BY created_at LIMIT 1`
    if (!profiles[0]) return NextResponse.json({ error: "Account profile not found." }, { status: 409 })
    const rows = await sql`UPDATE device_authorizations SET approved_account_id = ${session.accountId}, profile_id = ${profiles[0].id}
      WHERE user_code = ${userCode} AND approved_account_id IS NULL AND expires_at > now()
      RETURNING device_name`
    if (!rows.length) return NextResponse.json({ error: "Code expired, invalid, or already used." }, { status: 404 })
    return NextResponse.json({ ok: true, deviceName: rows[0].device_name })
  } catch {
    return NextResponse.json({ error: "Could not approve this device." }, { status: 503 })
  }
}
