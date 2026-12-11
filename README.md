# NextCode

**NextCode** é um ambiente de desenvolvimento assistido por IA com interface Desktop, CLI, serviços de atualização e um painel Cloud.

Este repositório reúne o código do produto, ferramentas de instalação, documentação, recursos de agentes e serviços auxiliares. Este README ajuda você a entender onde cada parte fica antes de alterar o código.

> **Status:** algumas áreas estão em desenvolvimento. Consulte [o mapa de funcionalidades](docs/FEATURES.md) e os workflows do GitHub Actions antes de assumir que uma integração está pronta.

## Comece por aqui

| Quero… | Abra… |
|---|---|
| Entender o projeto | [Arquitetura](docs/ARCHITECTURE.md) |
| Preparar o ambiente | [Desenvolvimento local](docs/DEVELOPMENT.md) |
| Encontrar um arquivo | [Mapa da source](docs/PROJECT_MAP.md) |
| Instalar no Windows | [Guia da comunidade](setup/LEIA-ME.md) |
| Entender o instalador | [Documentação do setup](setup/README.md) |
| Trabalhar no painel Cloud | [Cloud README](cloud/README.md) |
| Trabalhar na API de atualização | [API README](api/README.md) |
| Contribuir | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Reportar vulnerabilidade | [SECURITY.md](SECURITY.md) |
| Read in English | [README.en.md](README.en.md) |

## Estrutura

```text
NextCode/
├── src/                  # Engine principal e monorepo baseado no OpenCode
│   ├── packages/         # CLI, Desktop, Core, Server, UI, AI e bibliotecas
│   ├── services/         # Serviços do monorepo
│   ├── infra/            # Infraestrutura e deploys do upstream
│   └── script/           # Ferramentas de desenvolvimento e build
├── cloud/                # Aplicação web Next.js e API de controle remoto
├── api/                  # API/manifesto de atualização e site de downloads
├── setup/                # Instalador, atualização e diagnóstico Windows
├── Skills/               # Skills distribuídas com o NextCode
├── SubAgents/            # Definições dos subagentes
├── docs/                 # Documentação central
├── build.bat             # Atalho de build Desktop/CLI
├── setup.bat             # Atalho de instalação global
└── install.bat           # Atalho do instalador da comunidade
```

A pasta `src/` é um workspace Bun independente. Execute os comandos do engine dentro dela. `cloud/` e `api/` são serviços separados, com dependências próprias.

## Requisitos

- Windows 10/11 para os atalhos e instaladores `.bat`/PowerShell.
- [Bun](https://bun.sh/) na versão indicada em `src/package.json` para desenvolver o engine.
- Node.js 22+ para o painel Cloud.
- Git.
- Dependências adicionais podem ser necessárias para compilar o Desktop; veja [Desenvolvimento](docs/DEVELOPMENT.md).

## Clonar e executar

```powershell
git clone https://github.com/Speed7xiss/NextCode-By-Speed7xiss.git
cd NextCode-By-Speed7xiss
```

Engine:

```powershell
cd src
bun install
bun run dev
```

Painel Cloud:

```powershell
cd cloud
npm install
Copy-Item .env.example .env.local
npm run dev
```

Configure as variáveis necessárias em `.env.local`. Nunca envie credenciais reais em issues, commits ou pull requests.

## Componentes principais

- **Engine:** código principal em `src/packages/`. CLI, Desktop e interfaces compartilham bibliotecas e serviços.
- **Setup Windows:** instaladores e scripts em `setup/`; os arquivos da raiz são atalhos.
- **Cloud:** painel web e endpoints em `cloud/app/`; banco e migrations em `cloud/db/`.
- **Update API:** manifesto, servidor e páginas auxiliares em `api/`.
- **Skills/SubAgents:** recursos carregados pelo ambiente de agentes; consulte os READMEs de cada pasta.

## Segurança

O NextCode pode operar ferramentas que leem e alteram arquivos, executam processos e acessam serviços configurados. Confirmações na interface não são isolamento de segurança. Use uma VM ou container para testar código não confiável e revise as permissões de ferramentas, MCPs, plugins e subagentes.

Consulte [SECURITY.md](SECURITY.md) antes de expor o servidor ou conectar integrações.

## Licenciamento e atribuição

O engine em `src/` inclui código derivado do projeto OpenCode e mantém o aviso de licença em [src/LICENSE](src/LICENSE). Preserve avisos de copyright e licenças de terceiros.

Os arquivos específicos do NextCode fora de `src/` não possuem, neste momento, um arquivo de licença geral na raiz. Não presuma que a licença MIT de `src/` se estende automaticamente a todo o repositório. O mantenedor precisa definir a licença geral antes de conceder permissões amplas de reutilização.

## Comunidade

Faça alterações pequenas, explique como reproduzir problemas e informe exatamente quais testes executou. Veja [CONTRIBUTING.md](CONTRIBUTING.md).
