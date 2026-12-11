import { NextRequest, NextResponse } from "next/server"
import { getSql } from "@/lib/db"
import { getSession } from "@/lib/session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET() {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  try {
    const sql = getSql()
    const rows = await sql`SELECT id, name, created_at FROM profiles WHERE account_id = ${session.accountId} ORDER BY created_at`
    return NextResponse.json({ profiles: rows }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Profile service unavailable." }, { status: 503 })
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const body = await request.json().catch(() => null) as { name?: unknown } | null
  const name = typeof body?.name === "string" ? body.name.trim() : ""
  if (!name || name.length > 48) return NextResponse.json({ error: "Profile name must contain 1–48 characters." }, { status: 400 })
  try {
    const sql = getSql()
    const rows = await sql`INSERT INTO profiles (account_id, name) VALUES (${session.accountId}, ${name}) RETURNING id, name, created_at`
    return NextResponse.json({ profile: rows[0] }, { status: 201 })
  } catch {
    return NextResponse.json({ error: "Could not create profile." }, { status: 503 })
  }
}
