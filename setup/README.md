# Setup — NextCode

Esta é a pasta da comunidade. Comece pelo **LEIA-ME.md** — ele explica os botões
numerados em português, com a URL da API já configurada.

Estrutura:

```
setup/
  1 - INSTALAR.bat       <- botão da comunidade
  2 - ATUALIZAR.bat      <- botão da comunidade
  3 - DIAGNOSTICO.bat    <- botão da comunidade
  4 - MODELO LOCAL.bat   <- opcional, IA local via llama.cpp
  LEIA-ME.md             <- guia da comunidade
  README.md              <- esta referência técnica
  scripts/               <- implementação (.ps1), uso interno
```

Os `.bat` na raiz do projeto são atalhos para os botões numerados.

Ordem para uma máquina nova:

1. `1 - INSTALAR.bat` — valida pacote, instala WebView2, instala e verifica o Cloudflare WARP obrigatório, configura CLI/modelo e conecta Discord
2. `3 - DIAGNOSTICO.bat` — mostra reset, proxy WARP, MITM e API; aplica correções
3. `2 - ATUALIZAR.bat -Check` — consulta a versão no manifesto
4. `2 - ATUALIZAR.bat` — valida HTTPS, tamanho e SHA-256, troca o engine e mantém rollback

Implementação em `scripts\`:

| Arquivo | Função |
|---|---|
| `install.ps1` | instalador com validação de pacote, WebView2, bundle com rollback e instalação/verificação obrigatória do Cloudflare WARP |
| `setup.ps1` | instala `nextcode.exe` e o alias compatível `opencode.exe` a partir do mesmo engine; AGENTS.md + Skills + SubAgents |
| `doctor.ps1` | diagnóstico e correção de reset/proxy/API |
| `autoupdate.ps1` | updater por manifesto com hash e rollback |
| `select-nextcode-model.ps1` | default `opencode/*-free` |
| `validate-agents.ps1` | valida frontmatter, IDs, corpos e sincronização do payload |
| `local-model.ps1` | instala/configura llama.cpp; o desktop inicia e encerra o processo local automaticamente |
| `enable-memory.ps1` | registra `opencode-mem@3` sem substituir o JSONC do usuário e configura memória adaptativa |

Logs e rollback: `backup\autoupdate.log`, `backup\opencode-cli-<versao>.exe`,
`backup\autoupdate-state.json`. Config da API: `update-api.txt` na raiz do projeto.
