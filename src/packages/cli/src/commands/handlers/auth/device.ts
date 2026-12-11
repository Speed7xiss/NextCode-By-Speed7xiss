import { Effect } from "effect"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"
import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { openUrl } from "../../../ui/prompt"

const CLOUD = "https://nextcode-cloud.vercel.app"
const credentialFile = join(homedir(), ".nextcode", "device.json")

export default Runtime.handler(Commands.commands.auth.commands.device, () =>
  Effect.gen(function* () {
    const existing = yield* Effect.tryPromise({
      try: async () => {
        const saved = JSON.parse(await readFile(credentialFile, "utf8")) as { token?: string; cloud?: string }
        if (!saved.token || saved.cloud !== CLOUD) return undefined
        const response = await fetch(`${CLOUD}/api/v1/devices/verify`, {
          headers: { Authorization: `Bearer ${saved.token}` },
          cache: "no-store",
          signal: AbortSignal.timeout(10_000),
        })
        return response.ok ? saved.token : undefined
      },
      catch: error => error instanceof Error ? error : new Error(String(error)),
    }).pipe(Effect.orElseSucceed(() => undefined))
    if (existing) {
      process.stdout.write("This NextCode installation is already connected to Discord.\n")
      return
    }

    const start = yield* Effect.tryPromise({
      try: async () => {
        const response = await fetch(`${CLOUD}/api/v1/devices/authorize`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ deviceName: `${process.platform} · ${process.arch}` }),
          signal: AbortSignal.timeout(15_000),
        })
        if (!response.ok) throw new Error("Could not start NextCode device authorization.")
        return await response.json() as { device_code: string; user_code: string; verification_uri: string; expires_in: number; interval: number }
      },
      catch: error => error,
    })
    process.stdout.write("\nConnect NextCode to your Discord account\n")
    process.stdout.write(`Open: ${start.verification_uri}\nCode: ${start.user_code}\n\n`)
    yield* openUrl(start.verification_uri)
    const deadline = Date.now() + Math.min(Math.max(start.expires_in || 600, 30), 600) * 1000
    let token: string | undefined
    while (Date.now() < deadline) {
      yield* Effect.sleep(`${Math.max(3, start.interval)} seconds`)
      const result = yield* Effect.tryPromise({
        try: async () => {
          let response: Response
          try {
            response = await fetch(`${CLOUD}/api/v1/devices/token`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ device_code: start.device_code }),
              signal: AbortSignal.timeout(10_000),
            })
          } catch {
            return undefined
          }
          const data = await response.json() as { access_token?: string; token_type?: string; error?: string }
          if (response.status === 428 && data.error === "authorization_pending") return undefined
          if (response.status === 429 || response.status >= 500) return undefined
          if (!response.ok) throw new Error(data.error || "Device authorization failed.")
          if (!data.access_token || data.token_type?.toLowerCase() !== "bearer") {
            throw new Error("NextCode Cloud returned invalid device credentials.")
          }
          return data.access_token
        },
        catch: error => error,
      })
      if (result) { token = result; break }
      process.stdout.write(".")
    }
    if (!token) return yield* Effect.fail(new Error("Device authorization expired. Run the command again."))
    yield* Effect.tryPromise({
      try: async () => {
        await mkdir(join(homedir(), ".nextcode"), { recursive: true, mode: 0o700 })
        const temporaryFile = `${credentialFile}.tmp`
        await writeFile(temporaryFile, JSON.stringify({ token, cloud: CLOUD, createdAt: new Date().toISOString() }), { mode: 0o600 })
        await rename(temporaryFile, credentialFile)
      },
      catch: error => error,
    })
    process.stdout.write("\nDiscord account connected to this NextCode installation.\n")
  }),
)
