import { readFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"

const CLOUD = "https://nextcode-cloud.vercel.app"
const credentialFile = join(homedir(), ".nextcode", "device.json")

type Credential = {
  token?: string
  cloud?: string
}

/** Fails closed unless this installation has a valid Discord-linked NextCode Cloud device. */
export async function verifyNextCodeCloudDevice() {
  let credential: Credential
  try {
    credential = JSON.parse(await readFile(credentialFile, "utf8")) as Credential
  } catch {
    throw new Error("NextCode account required. Run `nextcode auth device` and approve this installation with Discord.")
  }

  if (!credential.token || credential.cloud !== CLOUD) {
    throw new Error("NextCode account required. Run `nextcode auth device` and approve this installation with Discord.")
  }

  let response: Response
  try {
    response = await fetch(`${CLOUD}/api/v1/devices/verify`, {
      headers: { Authorization: `Bearer ${credential.token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    throw new Error("Could not verify your NextCode Discord session. Check your internet connection.")
  }

  if (response.status === 401) {
    throw new Error("This NextCode device is no longer authorized. Run `nextcode auth device` to connect Discord again.")
  }
  if (!response.ok) {
    throw new Error("NextCode Cloud is temporarily unavailable. Try again when the service is reachable.")
  }

  const result = (await response.json()) as { authenticated?: boolean }
  if (result.authenticated !== true) {
    throw new Error("This NextCode device is not authorized. Run `nextcode auth device` to connect Discord again.")
  }
}
