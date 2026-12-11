import { NextResponse } from "next/server"
import { getSql } from "@/lib/db"
import { getSession } from "@/lib/session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type Context = { params: Promise<{ jobId: string }> }

export async function POST(_request: Request, context: Context) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { jobId } = await context.params
  if (!/^[0-9a-f-]{36}$/i.test(jobId)) return NextResponse.json({ error: "Invalid job ID." }, { status: 400 })
  try {
    const sql = getSql()
    const rows = await sql`
      UPDATE jobs j
      SET status = 'cancelled', updated_at = now(), completed_at = now()
      FROM profiles p
      WHERE j.id = ${jobId}
        AND j.profile_id = p.id
        AND p.account_id = ${session.accountId}
        AND j.status IN ('queued', 'running')
      RETURNING j.id, j.status
    `
    if (!rows.length) return NextResponse.json({ error: "Task not found or already finished." }, { status: 404 })
    return NextResponse.json({ job: rows[0] }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Could not cancel task." }, { status: 503 })
  }
}
