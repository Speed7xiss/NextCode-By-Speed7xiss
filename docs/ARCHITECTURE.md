# Arquitetura

## Visão de alto nível

```text
Desktop ─┐
         ├── NextCode Engine (src/packages)
CLI ─────┘          ├── Providers / Models
                    ├── Tools / Plugins / Skills
                    └── Sessions / Projects

Web browser ──> Cloud (cloud/)
                    ├── Auth / Profiles / Projects
                    ├── Devices / Jobs
                    └── Database (Neon)

Windows setup ──> setup/
Updater ────────> api/ ──> Release artifacts
```

## Engine: `src/`

O engine é um monorepo Bun baseado no OpenCode. Os workspaces são declarados em `src/package.json`. Não mova pacotes nem altere aliases sem verificar workspaces, dependências `workspace:*`, TypeScript, scripts de build e empacotamento.

- `packages/cli`: entrypoint e ciclo de vida da CLI.
- `packages/desktop`: aplicação Electron.
- `packages/core`: lógica de domínio, ferramentas e persistência.
- `packages/server`: servidor e composição do runtime.
- `packages/app` e `packages/tui`: interfaces.
- `packages/ai`: protocolos e provedores de IA.
- `packages/schema`, `packages/protocol` e `packages/client`: contratos e cliente de API.

## Cloud: `cloud/`

Aplicação Next.js separada do workspace Bun. Páginas ficam em `app/`, endpoints em `app/api/`, utilitários em `lib/` e banco em `db/`. Schema e migrations devem evoluir juntos.

A Cloud é um plano de controle. Execução remota exige um agente Desktop/CLI conectado; inserir uma tarefa no banco não significa que ela foi executada.

## Setup: `setup/`

Scripts PowerShell implementam instalação, atualização, diagnóstico e configuração do modelo local. Arquivos numerados `.bat` são atalhos para o usuário final. `setup/payload/` contém recursos distribuídos pelo instalador.

Ao alterar Skills, SubAgents ou AGENTS, verifique se o payload espelha a pasta de origem e execute o validador disponível em `setup/scripts/`.

## Update API: `api/`

Contém manifesto de versão, handlers e interfaces de distribuição. O manifesto deve apontar para artefatos reais e seus hashes SHA-256 precisam corresponder ao arquivo publicado.

## Regras de dependência

- O engine não importa código da Cloud em runtime.
- A Cloud não depende de arquivos internos do engine em runtime.
- Setup consome releases/artefatos publicados, não builds locais ignorados pelo Git.
- APIs validam autenticação, autorização e entradas na fronteira.
- Segredos nunca entram em manifests, logs, exemplos ou artefatos públicos.
