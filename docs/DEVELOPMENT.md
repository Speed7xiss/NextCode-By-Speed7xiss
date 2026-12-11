# Desenvolvimento local

## Ferramentas

- Git.
- Bun na versão declarada em `src/package.json` (atualmente `bun@1.4.4`).
- Node.js 22+ e npm para `cloud/`.
- Windows 10/11 para scripts `.bat`/PowerShell.
- Dependências nativas adicionais podem ser necessárias para Electron, PTY e módulos opcionais.

## Engine

```powershell
cd src
bun --version
bun install
bun run dev
```

Comandos úteis de `src/package.json`:

```powershell
bun run dev
bun run dev:desktop
bun run dev:web
bun run lint
bun run typecheck
bun run check
```

O script `test` da raiz do workspace não executa testes globais. Rode testes no pacote alterado, por exemplo:

```powershell
cd packages/core
bun run test
bun run typecheck
```

Consulte o `package.json` do pacote antes de assumir que um script existe.

## Cloud

```powershell
cd cloud
npm install
Copy-Item .env.example .env.local
npm run dev
```

Configure variáveis localmente. Nunca use valores reais em exemplos ou commits. Para build:

```powershell
npm run build
```

## Build Windows

Leia os scripts antes de executá-los: alguns passos instalam componentes do sistema, alteram PATH ou solicitam privilégios administrativos.

## Antes de abrir um PR

1. Rode formatter/linter aplicável ao pacote.
2. Rode typecheck e testes relevantes.
3. Faça build quando alterar configuração, entrypoints ou dependências.
4. Verifique se nenhum segredo, arquivo temporário ou artefato foi incluído.
5. Atualize documentação se comportamento, instalação ou configuração mudou.

Ao relatar um erro, inclua SO/versão, Bun/Node, comando exato e mensagem completa com credenciais removidas.
