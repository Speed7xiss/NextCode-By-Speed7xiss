import { NextRequest, NextResponse } from "next/server"
import { createHash, randomBytes } from "node:crypto"
import { getSql } from "@/lib/db"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function hash(value: string) {
  return createHash("sha256").update(value).digest("hex")
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({})) as { deviceName?: unknown }
  const deviceName = typeof body.deviceName === "string" ? body.deviceName.trim().slice(0, 80) : "NextCode device"
  const deviceCode = randomBytes(32).toString("base64url")
  const userCode = Array.from(randomBytes(5), value => (value % 36).toString(36)).join("").toUpperCase().match(/.{1,5}/g)?.join("-") ?? randomBytes(5).toString("hex").toUpperCase()
  try {
    const sql = getSql()
    await sql`INSERT INTO device_authorizations (device_code_hash, user_code, device_name, expires_at)
      VALUES (${hash(deviceCode)}, ${userCode}, ${deviceName}, now() + interval '10 minutes')`
    return NextResponse.json({
      device_code: deviceCode,
      user_code: userCode,
      verification_uri: new URL("/device", request.url).toString(),
      expires_in: 600,
      interval: 3,
    }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Could not start device authorization." }, { status: 503 })
  }
}
