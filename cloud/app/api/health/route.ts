import { NextResponse } from "next/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET() {
  const databaseConfigured = Boolean(process.env.DATABASE_URL)
  return NextResponse.json({
    ok: true,
    service: "nextcode-cloud-api",
    database: databaseConfigured ? "configured" : "pending",
    auth: process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET ? "configured" : "pending",
    timestamp: new Date().toISOString(),
  }, { headers: { "Cache-Control": "no-store" } })
}
