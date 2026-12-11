# Contribuindo com o NextCode

Obrigado por contribuir! Este guia mantém as mudanças fáceis de revisar.

## Antes de começar

1. Leia [a arquitetura](docs/ARCHITECTURE.md) e [o mapa da source](docs/PROJECT_MAP.md).
2. Procure issues e pull requests existentes.
3. Para mudanças grandes, abra uma issue com o problema e a proposta.
4. Não mova diretórios do monorepo sem confirmar os limites de dependência.

## Ambiente

- Engine: Bun, conforme `src/package.json`.
- Cloud: Node.js 22+ e npm.
- Scripts Windows: PowerShell e Windows 10/11.

Consulte [Desenvolvimento](docs/DEVELOPMENT.md).

## Fluxo

```bash
git switch main
git pull
git switch -c tipo/resumo-curto
```

Faça uma mudança focada por PR. Use commits convencionais:

- `feat(area): adiciona capacidade`
- `fix(area): corrige comportamento`
- `docs: esclarece configuração`
- `refactor(area): reorganiza implementação`
- `test(area): cobre cenário`

## Qualidade

Antes de enviar:
- execute lint e typecheck da área;
- rode testes relevantes;
- compile quando alterar build/empacotamento;
- teste os fluxos afetados manualmente;
- confira `git diff` e `git status`;
- remova logs temporários, credenciais e arquivos gerados.

Não declare testes que não executou. Se algo não puder ser validado, informe no PR.

## Pull requests

Inclua contexto, problema, solução, áreas afetadas, comandos de teste e resultados. Adicione screenshots para mudanças visuais e destaque riscos ou migrações. Mantenha o PR focado.

## Segurança

Não publique tokens, chaves, cookies, dumps de banco, dados pessoais ou logs com credenciais. Para vulnerabilidades, siga [SECURITY.md](SECURITY.md), não abra uma issue pública com detalhes exploráveis.
