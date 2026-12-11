import { NextRequest, NextResponse } from "next/server"
import { authenticateDevice } from "@/lib/device-auth"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  try {
    const device = await authenticateDevice(request)
    if (!device) return NextResponse.json({ error: "Invalid or revoked device credential." }, { status: 401 })
    const body = await request.json().catch(() => ({})) as { version?: unknown; capabilities?: unknown }
    const capabilities = Array.isArray(body.capabilities)
      ? body.capabilities.filter((value): value is string => typeof value === "string").slice(0, 30)
      : []
    return NextResponse.json({
      ok: true,
      device: { id: device.id, name: device.name },
      serverTime: new Date().toISOString(),
      capabilities,
      pollAfterSeconds: 5,
    }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Heartbeat service unavailable." }, { status: 503 })
  }
}
