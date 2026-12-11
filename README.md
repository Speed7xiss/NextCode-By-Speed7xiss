# NextCode

A electron app that idfk has opencode on wich has inf usage if u reset it by clicking a button

uhm

BTW TO MAKE IT WORK U NEED UR WARP MODE SET TO LOCAL PROXY
<img width="741" height="766" alt="image" src="https://github.com/user-attachments/assets/66984d05-9d81-42df-8181-3b69ef0150c1" />


So download the zip file here 

then click on build.bat and wait it takes a bit for first time
(build.bat closes any NextCode running from the old build folder before replacing it,
so you don't have to kill it by hand anymore)
then open the build folder: `NextCode.exe` is the desktop app and `nextcode.exe` is the standalone terminal CLI. Both use the same bundled engine, configuration, provider credentials, models, sessions and memory; they are separate executable entrypoints, not separate implementations. 
and after ur limit reached u just click on reset usage and it will reset your usage :D

heads up: cloudflare rate-limits new warp registrations after a few resets, and sometimes
hands back the same ip. after a few resets it can refuse for a while - when that happens the
reset console now retries a few times and then falls back to tor automatically. for the fallback
to work u need tor installed: either the Tor Browser or the tor expert bundle (tor.exe gets found
via PATH, `C:\Program Files\Tor\Tor\tor.exe` or inside a Tor Browser install).

## CLI setup (opencode, but NextCode)

`build.bat` gives u two executables: `NextCode.exe` (desktop) and `nextcode.exe` (CLI).
`setup.bat` installs the shared CLI engine as `nextcode` and keeps `opencode` as a compatibility alias:

1. run `build.bat` once (needs the engine in `build\resources\opencode-cli.exe`)
2. run `setup.bat`
3. run `nextcode auth device` once and approve the device in the browser with Discord
4. open a new terminal and type `nextcode` (or `opencode` for compatibility)

setup copies the same engine to `%LOCALAPPDATA%\NextCode\bin\nextcode.exe` and `opencode.exe`, puts that folder first
on your user PATH, installs this folder's `AGENTS.md` and `SubAgents\` into
`%USERPROFILE%\.config\opencode\`, and registers `Skills\` in `opencode.json`. your existing
config is backed up and only the `skills` entry is touched. re-running setup only copies files
that changed.

`autoupdate.bat` updates the Desktop-bundled engine and both installed CLI copies together; no setup rerun is needed.

`uninstall.bat` removes exactly the files setup wrote (tracked in
`%LOCALAPPDATA%\NextCode\installed-files.txt`), restores `opencode.json` and cleans PATH.

## Discord account required

NextCode Desktop and the standalone CLI use the same NextCode Cloud device authorization.
On the first Desktop launch, NextCode opens the Discord device-approval flow. In a terminal,
run `nextcode auth device` to connect the CLI installation. Both clients reuse the same
device credential at `%USERPROFILE%\.nextcode\device.json` on Windows.

A valid Discord-linked device is required before the local engine starts. If a device is
revoked in NextCode Cloud, reconnect it with `nextcode auth device`. Keep the local
`device.json` file private; it contains the device credential.

## Adaptive memory

NextCode installs `opencode-mem@3` as an OpenCode plugin. It keeps project memories and a cross-project user profile in a local database, captures useful work after sessions go idle, and recalls relevant memories in later sessions. Embeddings run locally on CPU; the memory database is encrypted at rest and stored under `%USERPROFILE%\\.opencode-mem\\data`.

The setup preserves the existing `opencode.json` / `opencode.jsonc` file and adds only the plugin registration. Plugin settings live in `%USERPROFILE%\\.config\\opencode\\opencode-mem.jsonc`. Auto-capture uses the provider and model selected in the OpenCode config; the configured provider must support structured output. The memory dashboard is local-only at `http://127.0.0.1:4747`. Conversation context used for auto-capture is sent to that configured provider; local storage does not mean provider requests stay on-device.

## Automatic local model startup

Run `setup\\4 - MODELO LOCAL.bat` once to install llama.cpp and download the selected GGUF model. This writes `%LOCALAPPDATA%\\NextCode\\local-model.json`. When `NextCode.exe` starts, the desktop checks whether the configured local endpoint is already listening and starts `llama-server.exe` if needed. The process is stopped when the desktop app exits. The local provider is registered as `local/nextcode-local`; the exclusive provider remains the default unless `-SetDefault` is passed to the setup script.

## Exclusive brain (unlimited / vision / files)

No Ollama, no local runtime, no API key. The brain is the NextCode-only
`opencode/*-free` roster. Run `select-nextcode-model.bat` (or `opencode models`
and `/models`) to pick one. Default is `opencode/nemotron-3.5-super-vl-free` —
vision plus code — with `opencode/hy4-flash-free` as the fast fallback.

Infinite usage is NextCode's own reset: when the free limit appears, click
**reset usage** in the desktop app. The bundled WARP local proxy rotates the
exit IP and the console retries or falls back to Tor.

New skills in `Skills\`: `nextcode-exclusive-models` (roster, vision, file
reading, memory ledger), `ncm-cognitive` (ground-truth manifest, evidence ledger,
failure breakers), `khaos-pentest-stages` (phase gates), `gods-eye-view-mcp`
(visual grounding + OSINT), `storm-breaker-lab` (lab-only phishing patterns).

New subagents in `SubAgents\`: vision, file-reader, memory, ncm, recon,
enumeration, vuln, fuzzing, authorization, authentication, exploitation, pivot,
validation, reporting, osint-globe. `setup.bat` installs all of them globally.

## Community install (one command)

All setup scripts live in `setup\` (see `setup\README.md`). The `.bat` files in
the project root are shortcuts to them. Give people the zip and this line:

```
install.bat
install.bat -ApiUrl https://your-update-api.vercel.app
install.bat -Bundle NextCode-3.0.0.zip -ApiUrl https://your-update-api.vercel.app
```

`install.ps1` checks WebView2, installs Cloudflare WARP when missing (one UAC
prompt), expands a bundle if given, runs `setup.ps1`, selects the exclusive
model, persists the update API URL as `NEXTCODE_UPDATE_API` for the user, runs
`doctor.ps1 -Fix`, then smoke-tests the CLI and model. No source build needed.

`doctor.bat` (add `-Fix` to apply safe corrections) diagnoses the three failures
people reported: reset, `ECONNREFUSED` on Updates, and WARP MITM/TLS errors. The
usual `ECONNREFUSED` cause is WARP sitting in `doh` mode while the app expects
`http://127.0.0.1:40000`; `-Fix` switches it to proxy mode, sets the port and
reconnects. It also checks `NO_PROXY` for loopback addresses.

## Autoupdate via your own API

Host `api/version.ts` on Vercel or `api/server.js` on Render (see `api/README.md`).
One manifest endpoint serves every machine — no more separate exes per release.

```
autoupdate.bat -Check     report available version
autoupdate.bat            download, verify SHA-256, stage, swap, keep rollback
```

`update.ts` delegates to the same rollback-capable PowerShell updater. NextCode disables the inherited OpenCode package updater so it cannot replace the fork with an upstream binary. Logs and rollback copies live in `backup\`.


