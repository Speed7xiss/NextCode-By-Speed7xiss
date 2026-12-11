"use client"

import { useState } from "react"

export default function DeviceAuthorizationPage() {
  const [code, setCode] = useState("")
  const [status, setStatus] = useState<"idle" | "working" | "success" | "error">("idle")
  const [message, setMessage] = useState("")

  async function approve(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setStatus("working")
    setMessage("")
    try {
      const response = await fetch("/api/v1/devices/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userCode: code }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Could not authorize device.")
      setStatus("success")
      setMessage(`Device authorized: ${data.deviceName}. You can return to NextCode.`)
    } catch (error) {
      setStatus("error")
      setMessage(error instanceof Error ? error.message : "Authorization failed.")
    }
  }

  return <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24, background: "#090b10", color: "#f5f6f8", fontFamily: "system-ui" }}>
    <section style={{ width: "100%", maxWidth: 420, padding: 28, border: "1px solid #252a35", borderRadius: 18, background: "#11151d" }}>
      <div style={{ color: "#9da8bb", fontSize: 13, letterSpacing: 2, textTransform: "uppercase" }}>NextCode Cloud</div>\n      <p style={{ marginTop: 10 }}><a href="/api/v1/auth/discord" target="_blank" rel="noreferrer" style={{ color: "#a9c6ff" }}>Sign in with Discord</a></p>
      <h1 style={{ fontSize: 26, margin: "12px 0" }}>Authorize a device</h1>
      <p style={{ color: "#aab3c2", lineHeight: 1.6 }}>Enter the code displayed by NextCode Desktop or CLI. Make sure you are signed in with the Discord account you want to use.</p>
      <form onSubmit={approve}>
        <label htmlFor="device-code" style={{ display: "block", margin: "22px 0 8px", fontSize: 13, color: "#c5ccda" }}>Device code</label>
        <input id="device-code" value={code} onChange={event => setCode(event.target.value.toUpperCase())} placeholder="ABCDE-FGHIJ" maxLength={11} autoCapitalize="characters" required style={{ width: "100%", boxSizing: "border-box", padding: 15, borderRadius: 10, border: "1px solid #343c4b", background: "#090d14", color: "white", fontSize: 20, letterSpacing: 3, textAlign: "center" }} />
        <button disabled={status === "working" || status === "success"} style={{ width: "100%", marginTop: 16, padding: 14, border: 0, borderRadius: 10, background: "#e5e9f2", color: "#10141c", fontWeight: 700, cursor: "pointer" }}>{status === "working" ? "Authorizing..." : status === "success" ? "Authorized" : "Authorize device"}</button>
      </form>
      {message && <p role="status" style={{ color: status === "error" ? "#ff8f8f" : "#9de3b0", lineHeight: 1.5 }}>{message}</p>}
    </section>
  </main>
}
