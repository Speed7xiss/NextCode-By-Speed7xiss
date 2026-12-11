import { NextRequest, NextResponse } from "next/server"
import { createHash, randomBytes } from "node:crypto"
import { getSql } from "@/lib/db"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const hash = (value: string) => createHash("sha256").update(value).digest("hex")

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({})) as { device_code?: unknown }
  const deviceCode = typeof body.device_code === "string" ? body.device_code : ""
  if (deviceCode.length < 32 || deviceCode.length > 128) return NextResponse.json({ error: "Invalid device code." }, { status: 400 })
  try {
    const sql = getSql()
    const rows = await sql`SELECT id, profile_id, device_name, approved_account_id
      FROM device_authorizations WHERE device_code_hash = ${hash(deviceCode)} AND expires_at > now() LIMIT 1`
    const authorization = rows[0]
    if (!authorization) return NextResponse.json({ error: "expired_token" }, { status: 400 })
    if (!authorization.approved_account_id || !authorization.profile_id) {
      return NextResponse.json({ error: "authorization_pending" }, { status: 428, headers: { "Cache-Control": "no-store" } })
    }
    const credential = randomBytes(32).toString("base64url")
    const deviceRows = await sql`INSERT INTO devices (profile_id, name, credential_hash, last_seen_at)
      VALUES (${authorization.profile_id}, ${authorization.device_name}, ${hash(credential)}, now())
      RETURNING id, name`
    await sql`DELETE FROM device_authorizations WHERE id = ${authorization.id}`
    return NextResponse.json({ access_token: credential, token_type: "Bearer", device: deviceRows[0] }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Could not issue device credentials." }, { status: 503 })
  }
}
