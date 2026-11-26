# Setup — NextCode

Esta é a pasta da comunidade. Comece pelo **LEIA-ME.md** — ele explica os botões
`INSTALAR.bat`, `ATUALIZAR.bat` e `DIAGNOSTICO.bat` em português, com a URL da API
já configurada.

Este arquivo é a referência técnica dos scripts. Os `.bat` na raiz do projeto são
atalhos para os arquivos daqui.

Ordem para uma máquina nova:

1. `install.bat` — WebView2, WARP, setup global, modelo exclusivo e smoke test.
   - `install.bat -ApiUrl https://nextcode-by-speed7xiss.onrender.com/manifest.json`
   - `install.bat -Bundle NextCode-3.0.1.zip -ApiUrl ...`
2. `doctor.bat` — mostra reset, proxy WARP, MITM e API de update.
   - `doctor.bat -Fix` aplica as correções locais seguras.
3. `autoupdate.bat -Check` — consulta a versão no manifesto.
4. `autoupdate.bat` — baixa, valida SHA-256, troca o engine e mantém rollback.
5. `select-nextcode-model.bat` — escolhe o modelo exclusivo padrão.
6. `setup.bat` — reinstala CLI global, persona, skills e subagents.

Arquivos:

| Arquivo | Função |
|---|---|
| `install.ps1` / `.bat` | installer completo da comunidade |
| `setup.ps1` / `.bat` | CLI global + AGENTS.md + Skills + SubAgents |
| `doctor.ps1` / `.bat` | diagnóstico e correção de reset/proxy/API |
| `autoupdate.ps1` / `.bat` | updater por manifesto com hash e rollback |
| `select-nextcode-model.ps1` / `.bat` | default `opencode/*-free` |

Logs e rollback: `backup\autoupdate.log`, `backup\opencode-cli-<versao>.exe`,
`backup\autoupdate-state.json`. Config da API: `update-api.txt` na raiz do projeto.
