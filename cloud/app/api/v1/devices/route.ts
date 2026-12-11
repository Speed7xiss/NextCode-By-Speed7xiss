import { NextRequest, NextResponse } from "next/server"
import { getSql } from "@/lib/db"
import { getSession } from "@/lib/session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const profileId = request.nextUrl.searchParams.get("profileId")
  if (!profileId) return NextResponse.json({ error: "profileId is required." }, { status: 400 })

  try {
    const sql = getSql()
    const rows = await sql`
      SELECT d.id, d.name, d.last_seen_at, d.created_at
      FROM devices d
      JOIN profiles p ON p.id = d.profile_id
      WHERE d.profile_id = ${profileId}
        AND p.account_id = ${session.accountId}
        AND d.revoked_at IS NULL
      ORDER BY d.last_seen_at DESC NULLS LAST, d.created_at DESC
    `
    return NextResponse.json({ devices: rows }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Device service unavailable." }, { status: 503 })
  }
}
