import { createHash } from "node:crypto"
import { NextRequest } from "next/server"
import { getSql } from "@/lib/db"

export type AuthenticatedDevice = {
  id: string
  profile_id: string
  name: string
}

export async function authenticateDevice(request: NextRequest): Promise<AuthenticatedDevice | null> {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token || token.length < 32 || token.length > 128) return null
  const credentialHash = createHash("sha256").update(token).digest("hex")
  const sql = getSql()
  const rows = await sql`
    UPDATE devices d SET last_seen_at = now()
    WHERE d.credential_hash = ${credentialHash} AND d.revoked_at IS NULL
    RETURNING d.id, d.profile_id, d.name
  `
  return (rows[0] as AuthenticatedDevice | undefined) ?? null
}
