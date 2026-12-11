import { NextRequest, NextResponse } from "next/server"
import { authenticateDevice } from "@/lib/device-auth"
import { getSql } from "@/lib/db"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  try {
    const device = await authenticateDevice(request)
    if (!device) return NextResponse.json({ error: "Invalid or revoked device credential." }, { status: 401 })
    const sql = getSql()
    const rows = await sql`
      WITH candidate AS (
        SELECT j.id
        FROM jobs j
        JOIN projects p ON p.id = j.project_id
        WHERE j.profile_id = ${device.profile_id}
          AND j.status = 'queued'
          AND (p.workspace_device_id IS NULL OR p.workspace_device_id = ${device.id})
        ORDER BY j.created_at ASC
        LIMIT 1
      )
      UPDATE jobs j
      SET status = 'running',
          claimed_device_id = ${device.id},
          progress = 0,
          started_at = COALESCE(j.started_at, now()),
          updated_at = now()
      FROM candidate c
      WHERE j.id = c.id AND j.status = 'queued'
      RETURNING j.id, j.project_id, j.prompt, j.output_kind, j.language, j.created_at
    `
    return NextResponse.json({ job: rows[0] ?? null }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Could not claim a job. Apply the remote-agent database migration." }, { status: 503 })
  }
}
