import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { homedir, tmpdir } from "node:os"
import { join } from "node:path"
import { app } from "electron"

export type LocalMode = "tokens" | "cache" | "full"

function dataRoots() {
  const roots = [join(homedir(), ".local", "share", "opencode")]
  const xdg = process.env.XDG_DATA_HOME

  if (xdg) roots.push(join(xdg, "opencode"))

  return roots
}

function stateRoot() {
  return join(process.env.XDG_STATE_HOME || join(homedir(), ".local", "state"), "opencode")
}

function cacheRoots() {
  const roots = [join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "opencode"), join(tmpdir(), "focustor-data")]
  const userData = app.getPath("userData")

  for (const name of ["Cache", "Code Cache", "GPUCache", "logs"])
    roots.push(join(userData, name))

  return roots
}

function remove(target: string) {
  if (!existsSync(target)) return
  rmSync(target, { recursive: true, force: true })
}

function clearTokens() {
  for (const root of dataRoots()) remove(join(root, "auth.json"))

  mkdirSync(stateRoot(), { recursive: true })
  writeFileSync(join(stateRoot(), "nextcode-auth-reset"), "", "utf8")
}

function clearCache() {
  for (const root of cacheRoots()) remove(root)
}

function archiveChats() {
  const source = dataRoots().find((root) => existsSync(root))

  if (!source) return

  const destination = join(homedir(), "Desktop", `nextcode-chats-${Date.now()}`)
  mkdirSync(destination, { recursive: true })
  cpSync(source, destination, { recursive: true, force: true })
  remove(source)
}

/** macOS and Linux recovery: no detached console needed, the handlers relaunch after this returns. */
export function resetLocal(mode: LocalMode) {
  if (mode === "tokens") clearTokens()
  if (mode === "cache") clearCache()

  if (mode === "full") {
    archiveChats()
    clearTokens()
    clearCache()
  }
}
