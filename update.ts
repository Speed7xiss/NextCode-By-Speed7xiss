// Compatibility wrapper: all update behavior lives in the rollback-capable PowerShell updater.
import { spawnSync } from "node:child_process"
import { join } from "node:path"

if (process.platform !== "win32") {
  console.error("The NextCode Windows updater only runs on Windows.")
  process.exit(1)
}

const script = join(import.meta.dir, "setup", "scripts", "autoupdate.ps1")
const args = process.argv.slice(2).map((value) => {
  if (value === "--check") return "-Check"
  if (value === "--force") return "-Force"
  return value
})

const result = spawnSync(
  "powershell.exe",
  ["-NoLogo", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, ...args],
  { stdio: "inherit", windowsHide: true },
)

if (result.error) {
  console.error(result.error.message)
  process.exit(1)
}
process.exit(result.status ?? 1)
