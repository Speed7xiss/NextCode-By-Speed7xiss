import { NextRequest, NextResponse } from "next/server"
import { authenticateDevice } from "@/lib/device-auth"
import { getSql } from "@/lib/db"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type Context = { params: Promise<{ jobId: string }> }

export async function PATCH(request: NextRequest, context: Context) {
  try {
    const device = await authenticateDevice(request)
    if (!device) return NextResponse.json({ error: "Invalid or revoked device credential." }, { status: 401 })
    const { jobId } = await context.params
    if (!/^[0-9a-f-]{36}$/i.test(jobId)) return NextResponse.json({ error: "Invalid job ID." }, { status: 400 })
    const body = await request.json().catch(() => null) as Record<string, unknown> | null
    const status = body?.status
    const progress = typeof body?.progress === "number" ? Math.max(0, Math.min(100, Math.floor(body.progress))) : null
    const message = typeof body?.message === "string" ? body.message.slice(0, 2000) : null
    const error = typeof body?.error === "string" ? body.error.slice(0, 4000) : null
    if (!["running", "completed", "failed"].includes(String(status))) {
      return NextResponse.json({ error: "Status must be running, completed or failed." }, { status: 400 })
    }
    const sql = getSql()
    const rows = await sql`
      UPDATE jobs
      SET status = ${status as string},
          progress = COALESCE(${progress}, progress),
          result_summary = COALESCE(${message}, result_summary),
          error_message = CASE WHEN ${status as string} = 'failed' THEN ${error} ELSE error_message END,
          completed_at = CASE WHEN ${status as string} IN ('completed','failed') THEN now() ELSE completed_at END,
          updated_at = now()
      WHERE id = ${jobId}
        AND profile_id = ${device.profile_id}
        AND claimed_device_id = ${device.id}
        AND status = 'running'
      RETURNING id, status, progress, updated_at
    `
    if (!rows.length) return NextResponse.json({ error: "Job not found, not assigned to this device, or no longer active." }, { status: 404 })
    return NextResponse.json({ job: rows[0] }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Could not update job status. Apply the remote-agent database migration." }, { status: 503 })
  }
}

export async function GET(request: NextRequest, context: Context) {
  try {
    const device = await authenticateDevice(request)
    if (!device) return NextResponse.json({ error: "Invalid or revoked device credential." }, { status: 401 })
    const { jobId } = await context.params
    if (!/^[0-9a-f-]{36}$/i.test(jobId)) return NextResponse.json({ error: "Invalid job ID." }, { status: 400 })
    const sql = getSql()
    const rows = await sql`
      SELECT id, status, progress, updated_at
      FROM jobs
      WHERE id = ${jobId}
        AND profile_id = ${device.profile_id}
        AND claimed_device_id = ${device.id}
      LIMIT 1
    `
    if (!rows.length) return NextResponse.json({ error: "Job not found or not assigned to this device." }, { status: 404 })
    return NextResponse.json({ job: rows[0] }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Could not read job state." }, { status: 503 })
  }
}

