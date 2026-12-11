import { SignJWT, jwtVerify } from "jose"
import { cookies } from "next/headers"

const COOKIE = "nextcode_session"
function secret() {
  const value = process.env.NEXTCODE_SESSION_SECRET
  if (!value || value.length < 32) throw new Error("NEXTCODE_SESSION_SECRET must contain at least 32 characters")
  return new TextEncoder().encode(value)
}

export async function createSession(accountId: string) {
  const token = await new SignJWT({ accountId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(accountId)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret())
  const jar = await cookies()
  jar.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  })
}

export async function getSession() {
  const jar = await cookies()
  const token = jar.get(COOKIE)?.value
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, secret())
    if (typeof payload.sub !== "string") return null
    return { accountId: payload.sub }
  } catch {
    return null
  }
}

export async function clearSession() {
  const jar = await cookies()
  jar.set(COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 })
}
