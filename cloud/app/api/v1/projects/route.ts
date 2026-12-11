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
      SELECT p.id, p.name, p.description, p.created_at, p.updated_at
      FROM projects p JOIN profiles pr ON pr.id = p.profile_id
      WHERE pr.id = ${profileId} AND pr.account_id = ${session.accountId}
      ORDER BY p.updated_at DESC
    `
    return NextResponse.json({ projects: rows }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Project service unavailable." }, { status: 503 })
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const body = await request.json().catch(() => null) as { profileId?: unknown; name?: unknown; description?: unknown } | null
  const profileId = typeof body?.profileId === "string" ? body.profileId : ""
  const name = typeof body?.name === "string" ? body.name.trim() : ""
  const description = typeof body?.description === "string" ? body.description.trim().slice(0, 500) : null
  if (!profileId || !name || name.length > 80) return NextResponse.json({ error: "Valid profileId and project name are required." }, { status: 400 })
  try {
    const sql = getSql()
    const owned = await sql`SELECT id FROM profiles WHERE id = ${profileId} AND account_id = ${session.accountId}`
    if (!owned.length) return NextResponse.json({ error: "Profile not found." }, { status: 404 })
    const rows = await sql`
      INSERT INTO projects (profile_id, name, description)
      VALUES (${profileId}, ${name}, ${description})
      RETURNING id, name, description, created_at, updated_at
    `
    return NextResponse.json({ project: rows[0] }, { status: 201 })
  } catch {
    return NextResponse.json({ error: "Could not create project." }, { status: 503 })
  }
}
