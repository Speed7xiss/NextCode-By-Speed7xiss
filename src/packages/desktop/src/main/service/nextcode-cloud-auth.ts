import { clipboard, dialog, shell } from "electron"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"

const CLOUD = "https://nextcode-cloud.vercel.app"
const directory = join(homedir(), ".nextcode")
const credentialFile = join(directory, "device.json")

type DeviceCredential = {
  token?: string
  cloud?: string
}

type DeviceAuthorization = {
  device_code: string
  user_code: string
  verification_uri: string
  expires_in: number
  interval: number
}

async function verifyCredential(token: string) {
  const response = await fetch(`${CLOUD}/api/v1/devices/verify`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  })

  if (response.status === 401) return false
  if (!response.ok) throw new Error("NextCode Cloud could not verify this device. Check your connection and try again.")

  const result = (await response.json()) as { authenticated?: boolean }
  return result.authenticated === true
}

/** Ensures Desktop and the standalone CLI share one Discord-linked device credential. */
export async function ensureNextCodeDeviceAuthorization() {
  let saved: DeviceCredential | undefined

  try {
    saved = JSON.parse(await readFile(credentialFile, "utf8")) as DeviceCredential
  } catch {
    saved = undefined
  }

  if (saved?.token && saved.cloud === CLOUD && (await verifyCredential(saved.token))) return

  let start: DeviceAuthorization
  try {
    const response = await fetch(`${CLOUD}/api/v1/devices/authorize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceName: `Windows Desktop · ${process.arch}` }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) throw new Error("NextCode Cloud could not start device authorization.")
    start = (await response.json()) as DeviceAuthorization
  } catch (error) {
    throw error instanceof Error ? error : new Error("Could not reach NextCode Cloud.")
  }

  const verificationUrl = new URL(start.verification_uri)
  if (verificationUrl.origin !== CLOUD || !start.device_code || !start.user_code) {
    throw new Error("NextCode Cloud returned an invalid device authorization response.")
  }

  clipboard.writeText(start.user_code)
  await shell.openExternal(verificationUrl.toString())
  const deadline = Date.now() + Math.min(Math.max(start.expires_in || 600, 30), 600) * 1000
  const choice = await dialog.showMessageBox({
    type: "info",
    title: "Connect NextCode with Discord",
    message: `Enter this code in the browser page that just opened:\n\n${start.user_code}`,
    detail: "The code was copied to your clipboard. Sign in with Discord, paste it into the browser page, approve this device, then return here and choose Continue. This code expires in 10 minutes.",
    buttons: ["Continue", "Cancel"],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
  })
  if (choice.response !== 0) throw new Error("NextCode Discord authorization was cancelled.")

  const interval = Math.max(3, Math.min(start.interval || 3, 15)) * 1000

  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, interval))

    let response: Response
    try {
      response = await fetch(`${CLOUD}/api/v1/devices/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_code: start.device_code }),
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      })
    } catch {
      continue
    }

    const result = (await response.json().catch(() => ({}))) as {
      access_token?: string
      token_type?: string
      error?: string
    }

    if (response.status === 428 && result.error === "authorization_pending") continue
    if (response.status === 429 || response.status >= 500) continue
    if (!response.ok) throw new Error(result.error || "NextCode device authorization failed.")
    if (!result.access_token || result.token_type?.toLowerCase() !== "bearer") {
      throw new Error("NextCode Cloud returned invalid device credentials.")
    }

    await mkdir(directory, { recursive: true, mode: 0o700 })
    const temporaryFile = `${credentialFile}.tmp`
    await writeFile(
      temporaryFile,
      JSON.stringify({ token: result.access_token, cloud: CLOUD, createdAt: new Date().toISOString() }),
      { encoding: "utf8", mode: 0o600 },
    )
    await rename(temporaryFile, credentialFile)
    return
  }

  throw new Error("NextCode Discord authorization expired. Restart NextCode and try again.")
}
