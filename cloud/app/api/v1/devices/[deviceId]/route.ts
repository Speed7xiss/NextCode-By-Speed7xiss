import { NextResponse } from "next/server"
import { getSql } from "@/lib/db"
import { getSession } from "@/lib/session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type Context = { params: Promise<{ deviceId: string }> }

export async function DELETE(_request: Request, context: Context) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { deviceId } = await context.params
  if (!/^[0-9a-f-]{36}$/i.test(deviceId)) {
    return NextResponse.json({ error: "Invalid device ID." }, { status: 400 })
  }

  try {
    const sql = getSql()
    const rows = await sql`
      UPDATE devices d
      SET revoked_at = now()
      FROM profiles p
      WHERE d.id = ${deviceId}
        AND d.profile_id = p.id
        AND p.account_id = ${session.accountId}
        AND d.revoked_at IS NULL
      RETURNING d.id
    `
    if (!rows.length) return NextResponse.json({ error: "Device not found or already revoked." }, { status: 404 })
    return NextResponse.json({ ok: true, revoked: rows[0].id }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Could not revoke device access." }, { status: 503 })
  }
}
