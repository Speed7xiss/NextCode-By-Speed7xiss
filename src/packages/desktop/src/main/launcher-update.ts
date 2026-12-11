export * as LauncherUpdate from "./launcher-update"

import { execFile, spawn } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join } from "node:path"
import { promisify } from "node:util"
import { app } from "electron"
import type { LauncherUpdateStatus } from "@opencode/app/desktop"
import { LauncherUpdateChanged } from "../shared/ipc-rpc/events"
import { emitIpcEvent } from "./ipc-events"
import { getMainWindows } from "./windows"

const run = promisify(execFile)

// The release feed of this fork. Names are constants so a changed release layout is a one-line fix.
const RELEASES = "https://api.github.com/repos/Speed7xiss/NextCode-By-Speed7xiss/releases/latest"

const ASSET = "nextcode-launcher-win-x64.zip"

const SUMS = "SHA256SUMS"

const CHECK_EVERY_MS = 6 * 60 * 60 * 1000

const work = () => join(app.getPath("userData"), "nextcode-launcher-update")

const stateFile = () => join(work(), "state.json")

type Stored = {
  version: string
  current: string
  zip: string
  staged: string
  checkedAt: number
  retry: number
}

type Status = LauncherUpdateStatus

let status: Status = { status: "idle" }

let stored: Stored | undefined

let started = false

function read(): Stored | undefined {
  try {
    // SAFETY: the file is written only by save() with the Stored shape; a bad parse falls back to undefined.
    return JSON.parse(readFileSync(stateFile(), "utf8")) as Stored
  } catch {
    return undefined
  }
}

function save(value: Stored | undefined) {
  mkdirSync(work(), { recursive: true })
  stored = value

  if (value) writeFileSync(stateFile(), JSON.stringify(value), "utf8")
  else rmSync(stateFile(), { force: true })
}

function eventData(next: Status) {
  return {
    status: next.status,
    version: "version" in next ? next.version : undefined,
    current: "current" in next ? next.current : undefined,
    detail: "detail" in next ? next.detail : undefined,
  }
}

function publish(next: Status) {
  status = next

  for (const win of getMainWindows()) emitIpcEvent(win.webContents, new LauncherUpdateChanged(eventData(next)))
}

function version(value: string) {
  return value.replace(/^v/, "").trim()
}

function newer(candidate: string, current: string) {
  const a = version(candidate).split(/[.-]/).map(Number)
  const b = version(current).split(/[.-]/).map(Number)

  for (let i = 0; i < 3; i++) {
    const left = a[i] ?? 0
    const right = b[i] ?? 0

    if (left !== right) return left > right
  }

  return false
}

function ps(value: string) {
  return `'${value.replace(/'/g, "''")}'`
}

async function download(url: string, destination: string) {
  const response = await fetch(url, {
    headers: { "User-Agent": "NextCode-launcher", Accept: "application/octet-stream" },
    signal: AbortSignal.timeout(120_000),
  })

  if (!response.ok) throw new Error(`release asset returned HTTP ${response.status}`)
  writeFileSync(destination, Buffer.from(await response.arrayBuffer()))
}

async function verify(zip: string, expected: string) {
  const digest = createHash("sha256").update(readFileSync(zip)).digest("hex").toLowerCase()
  const wanted = expected.trim().split(/\s+/)[0]?.toLowerCase()

  if (!wanted || digest !== wanted) throw new Error(`SHA256 mismatch: got ${digest}, expected ${wanted}`)
}

async function extract(zip: string, destination: string) {
  mkdirSync(destination, { recursive: true })
  await run("powershell.exe", [
    "-NoLogo",
    "-NoProfile",
    "-Command",
    `Expand-Archive -LiteralPath ${ps(zip)} -DestinationPath ${ps(destination)} -Force`,
  ], { windowsHide: true, timeout: 180_000 })
}

async function check() {
  if (status.status === "checking" || status.status === "downloading") return status

  publish({ status: "checking", version: stored?.version })

  // An already-verified staged build survives a failed download or a feed hiccup: offer it again
  // instead of throwing the good copy away and forcing another full download.
  if (stored?.staged && existsSync(stored.staged) && newer(stored.version, app.getVersion())) {
    publish({ status: "available", version: stored.version, current: app.getVersion() })

    return status
  }

  try {
    const response = await fetch(RELEASES, {
      headers: { "User-Agent": "NextCode-launcher", Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(20_000),
    })

    if (!response.ok) throw new Error(`release feed returned HTTP ${response.status}`)

    // SAFETY: the release feed is validated by the field reads below; a malformed response throws into the catch.
    const release = (await response.json()) as {
      tag_name?: string
      assets?: { name: string; browser_download_url: string; digest?: string }[]
    }
    const latest = release.tag_name

    if (!latest) throw new Error("release feed returned no tag")

    save({ ...(stored ?? empty()), version: latest, checkedAt: Date.now(), retry: 0 })

    if (!newer(latest, app.getVersion())) {
      publish({ status: "idle", version: app.getVersion() })

      return status
    }

    const assets = release.assets ?? []
    const zipAsset =
      assets.find((item) => item.name === ASSET) ??
      assets.find((item) => /\.zip$/i.test(item.name) && /win/i.test(item.name) && /x64|64/i.test(item.name)) ??
      assets.find((item) => /\.zip$/i.test(item.name))

    if (!zipAsset) {
      // Engine-only releases do not contain a Desktop bundle. They are valid releases,
      // not a launcher failure; wait for a release that includes the signed ZIP asset.
      publish({ status: "idle", version: app.getVersion() })
      return status
    }

    publish({ status: "downloading", version: version(latest) })

    const directory = work()
    const zip = join(directory, zipAsset.name)
    const staged = join(directory, "pending")

    await download(zipAsset.browser_download_url, zip)

    let expected = zipAsset.digest?.replace(/^sha256:/i, "")

    if (!expected) {
      const sumsAsset =
        assets.find((item) => item.name === SUMS) ??
        assets.find((item) => /sha256sums|checksums|\.sha256$/i.test(item.name))

      if (sumsAsset) {
        const list = join(directory, sumsAsset.name)

        await download(sumsAsset.browser_download_url, list)

        const line = readFileSync(list, "utf8")
          .split(/\r?\n/)
          .find((entry) => entry.toLowerCase().includes(zipAsset.name.toLowerCase()))

        if (line) expected = line.trim().split(/\s+/)[0]
      }
    }

    if (!expected) throw new Error("the release has no SHA256 digest for the launcher asset")

    await verify(zip, expected)
    rmSync(staged, { recursive: true, force: true })
    await extract(zip, staged)

    save({
      version: version(latest),
      current: app.getVersion(),
      zip,
      staged,
      checkedAt: Date.now(),
      retry: 0,
    })

    publish({ status: "available", version: version(latest), current: app.getVersion() })
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    publish({ status: "error", detail })
  }

  return status
}

function empty(): Stored {
  return {
    version: app.getVersion(),
    current: app.getVersion(),
    zip: "",
    staged: "",
    checkedAt: 0,
    retry: 0,
  }
}

function helper(target: Stored) {
  const executable = process.execPath
  const directory = dirname(executable)
  const backup = `${directory}.nextcode-old`
  const script = join(tmpdir(), `nextcode-launcher-swap-${process.pid}.ps1`)

  const lines = [
    "$ErrorActionPreference = 'Stop'",
    `while (Get-Process -Id ${process.pid} -ErrorAction SilentlyContinue) { Start-Sleep -Milliseconds 250 }`,
    `Start-Sleep -Milliseconds 400`,
    `if (Test-Path -LiteralPath ${ps(backup)}) { Remove-Item -LiteralPath ${ps(backup)} -Recurse -Force }`,
    `for ($i = 0; $i -lt 20; $i++) {`,
    `  try { Rename-Item -LiteralPath ${ps(directory)} -NewName ${ps(basename(backup))} -ErrorAction Stop; break } catch { Start-Sleep -Milliseconds 500 }`,
    `}`,
    `if (-not (Test-Path -LiteralPath ${ps(backup)})) { exit 1 }`,
    `Move-Item -LiteralPath ${ps(target.staged)} -Destination ${ps(directory)} -Force`,
    `Start-Process -FilePath ${ps(executable)} -WorkingDirectory ${ps(directory)}`,
  ]

  writeFileSync(script, `\uFEFF${lines.join("\r\n")}\r\n`, "utf8")

  return script
}

function install(): Status {
  if (status.status !== "available" || !stored) return status

  try {
    const script = helper(stored)
    spawn("powershell.exe", ["-NoLogo", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script], {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    }).unref()

    publish({ status: "ready", version: stored.version })

    setTimeout(() => app.quit(), 900)
  } catch (error) {
    publish({ status: "error", detail: error instanceof Error ? error.message : String(error) })
  }

  return status
}

/** Runs once at boot: prune a previous backup, reload state, then check the feed silently. */
export function start() {
  if (started || process.platform !== "win32" || !app.isPackaged) return
  started = true

  stored = read()

  setTimeout(() => void check(), 4_000).unref()

  const interval = setInterval(() => {
    if (Date.now() - (stored?.checkedAt ?? 0) < CHECK_EVERY_MS) return
    void check()
  }, CHECK_EVERY_MS)

  interval.unref()

  const old = `${dirname(process.execPath)}.nextcode-old`

  if (existsSync(old)) setTimeout(() => rmSync(old, { recursive: true, force: true }), 60_000).unref()
}

export function getStatus() {
  return status
}

export function checkNow() {
  return check()
}

export function installNow() {
  return install()
}
