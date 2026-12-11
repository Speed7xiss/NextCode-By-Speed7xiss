import { spawn, type ChildProcess } from "node:child_process"
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs"
import { createConnection } from "node:net"
import os from "node:os"
import path from "node:path"

type LocalModelConfig = {
  enabled?: boolean
  model?: string
  port?: number
  serverPath?: string
}

function stateDir() {
  const local = process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local")
  return path.join(local, "NextCode")
}

function writeLog(message: string) {
  try {
    const directory = path.join(stateDir(), "logs")
    mkdirSync(directory, { recursive: true })
    appendFileSync(path.join(directory, "local-model.log"), "[" + new Date().toISOString() + "] " + message + "\n", "utf8")
  } catch {
    // Diagnostics must never prevent the desktop from opening.
  }
}

function configPath() {
  return path.join(stateDir(), "local-model.json")
}

function portIsListening(port: number) {
  return new Promise<boolean>((resolve) => {
    const socket = createConnection({ host: "127.0.0.1", port })
    const finish = (value: boolean) => {
      socket.destroy()
      resolve(value)
    }
    socket.setTimeout(700)
    socket.once("connect", () => finish(true))
    socket.once("timeout", () => finish(false))
    socket.once("error", () => finish(false))
  })
}

/** Starts the optional llama.cpp server for this desktop session. */
export function startLocalModel() {
  let disposed = false
  let child: ChildProcess | undefined

  const stop = () => {
    disposed = true
    if (child && child.exitCode === null && !child.killed) {
      writeLog("Stopping the local model process because NextCode is closing.")
      child.kill()
    }
  }

  if (process.platform !== "win32") return stop

  void (async () => {
    const file = configPath()
    if (!existsSync(file)) return

    const config = JSON.parse(readFileSync(file, "utf8")) as LocalModelConfig
    if (config.enabled !== true) return
    if (typeof config.model !== "string" || !/^[\w.-]+\/[\w.-]+$/.test(config.model)) {
      throw new Error("Invalid local model id in local-model.json")
    }
    const port = config.port ?? 8080
    if (!Number.isInteger(port) || port < 1024 || port > 65535) {
      throw new Error("Invalid local model port in local-model.json")
    }

    const runtimeRoot = path.resolve(stateDir(), "local-runtime")
    const serverPath = path.resolve(config.serverPath || path.join(runtimeRoot, "llama-server.exe"))
    if (!serverPath.toLowerCase().startsWith(runtimeRoot.toLowerCase() + path.sep) || !existsSync(serverPath)) {
      throw new Error("llama-server.exe is missing from the installed NextCode local runtime")
    }

    if (await portIsListening(port) || disposed) {
      writeLog("Local model port " + port + " is already in use; not starting a second server.")
      return
    }

    writeLog("Starting local model " + config.model + " on 127.0.0.1:" + port + ".")
    child = spawn(serverPath, ["--host", "127.0.0.1", "--port", String(port), "-hf", config.model], {
      cwd: path.dirname(serverPath),
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    })
    child.stdout?.on("data", (chunk: Buffer) => writeLog(chunk.toString("utf8").trimEnd()))
    child.stderr?.on("data", (chunk: Buffer) => writeLog(chunk.toString("utf8").trimEnd()))
    child.once("error", (error) => writeLog("Could not start local model: " + error.message))
    child.once("exit", (code, signal) => {
      writeLog("Local model process exited (code=" + code + ", signal=" + signal + ").")
    })
    if (disposed && child.exitCode === null) child.kill()
  })().catch((error) => {
    writeLog("Local model startup skipped: " + (error instanceof Error ? error.message : String(error)))
  })

  return stop
}
