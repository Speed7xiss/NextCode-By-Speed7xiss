---
name: nextcode-local-ai
description: Optional local brain for NextCode via llama.cpp (not Ollama). Load when the user selects local/nextcode-local, for offline work, or for private files that must not leave the machine.
---

# NextCode local AI — optional, no Ollama

The default brain is the exclusive `opencode/*` roster from NextCode. This skill
exists only for the optional local runtime installed by `4 - MODELO LOCAL.bat`.
Never switch to it silently; the operator selects `local/nextcode-local`.

## Runtime

llama.cpp `llama-server` listens on `http://127.0.0.1:8080/v1` and is registered
as an OpenAI-compatible provider in `opencode.json`. The binary lives in
`local-runtime\`. Ollama is not used and is not installed by the setup.

- `-Check` prints the plan without downloading
- `-Model "org/repo-GGUF"` chooses the Hugging Face model
- `-Gpu` picks the CUDA binary; default is CPU
- `-SetDefault` makes local the default model (otherwise only selectable)

Small default: `ggml-org/Qwen3.5-0.8B-GGUF`. For vision, use a multimodal GGUF
plus its `mmproj` file and pass `--mmproj <path>` to the server.

## Capabilities

- text/code: local files, refactors, offline debugging
- vision: pass absolute image paths; report only legible content
- files: cpp/hpp/java/js/ts/py/txt/pdf via `read`, pdftotext or Python
- no quota, no account, no data leaves the machine — but quality depends on the
  GGUF and the hardware. Do not claim Opus-level output from a small local model.

## Rules

- Keep the factual ledger in `~/.config/opencode/session_memory.json`.
- Two identical failures → change approach; three → report the blocker.
- End every turn with a file on disk or a concrete diagnosis.
- If the local server is unreachable, say so and offer the exclusive cloud model.
