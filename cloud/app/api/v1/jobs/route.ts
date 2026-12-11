import { NextRequest, NextResponse } from "next/server"
import { getSql } from "@/lib/db"
import { getSession } from "@/lib/session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const languages = new Set(["rust", "javascript", "typescript", "python", "java", "csharp", "c", "cpp", "h", "hpp"])

export async function GET(request: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const profileId = request.nextUrl.searchParams.get("profileId")
  if (!profileId) return NextResponse.json({ error: "profileId is required." }, { status: 400 })
  try {
    const sql = getSql()
    const rows = await sql`
      SELECT j.id, j.project_id, j.prompt, j.output_kind, j.language, j.status, j.progress, j.result_summary, j.error_message, j.created_at, j.updated_at
      FROM jobs j JOIN profiles p ON p.id = j.profile_id
      WHERE p.id = ${profileId} AND p.account_id = ${session.accountId}
      ORDER BY j.created_at DESC LIMIT 100
    `
    return NextResponse.json({ jobs: rows }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Job service unavailable." }, { status: 503 })
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  const profileId = typeof body?.profileId === "string" ? body.profileId : ""
  const projectId = typeof body?.projectId === "string" ? body.projectId : ""
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : ""
  const outputKind = body?.outputKind === "single-file" ? "single-file" : body?.outputKind === "project-zip" ? "project-zip" : ""
  const language = typeof body?.language === "string" ? body.language.toLowerCase() : null
  const idempotencyKey = typeof body?.idempotencyKey === "string" ? body.idempotencyKey : ""
  if (!profileId || !projectId || !prompt || prompt.length > 12000 || !outputKind || !idempotencyKey || idempotencyKey.length > 128) {
    return NextResponse.json({ error: "Invalid job request." }, { status: 400 })
  }
  if (outputKind === "single-file" && (!language || !languages.has(language))) {
    return NextResponse.json({ error: "Unsupported output language." }, { status: 400 })
  }
  try {
    const sql = getSql()
    const owned = await sql`
      SELECT pr.id FROM projects pr JOIN profiles p ON p.id = pr.profile_id
      WHERE pr.id = ${projectId} AND p.id = ${profileId} AND p.account_id = ${session.accountId}
    `
    if (!owned.length) return NextResponse.json({ error: "Project not found." }, { status: 404 })
    const rows = await sql`
      INSERT INTO jobs (profile_id, project_id, requested_by, prompt, output_kind, language, idempotency_key)
      VALUES (${profileId}, ${projectId}, ${session.accountId}, ${prompt}, ${outputKind}, ${outputKind === "single-file" ? language : null}, ${idempotencyKey})
      ON CONFLICT (profile_id, idempotency_key) DO UPDATE SET idempotency_key = EXCLUDED.idempotency_key
      RETURNING id, project_id, output_kind, language, status, created_at
    `
    return NextResponse.json({ job: rows[0] }, { status: 202 })
  } catch {
    return NextResponse.json({ error: "Could not queue job. Check database migration." }, { status: 503 })
  }
}
