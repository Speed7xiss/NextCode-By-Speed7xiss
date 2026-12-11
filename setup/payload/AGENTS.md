# NextCode — instruções para agentes de desenvolvimento

Estas instruções orientam ferramentas de programação que trabalham neste repositório. Elas não substituem políticas de segurança, permissões do sistema ou instruções do mantenedor.

## Antes de alterar código

1. Leia o README da raiz e a documentação relevante em `docs/`.
2. Identifique o pacote responsável pela funcionalidade.
3. Confira os scripts e padrões já usados no pacote.
4. Declare pressupostos e peça esclarecimento quando um requisito essencial estiver ambíguo.
5. Prefira a menor alteração que resolva o problema.

## Regras de implementação

- Preserve APIs e comportamentos existentes, a menos que a tarefa peça uma mudança.
- Não invente funcionalidades, dependências ou abstrações sem necessidade.
- Evite mover arquivos do monorepo sem atualizar imports, workspaces, scripts, testes e empacotamento.
- Não edite código gerado manualmente; use o gerador documentado.
- Valide entradas nas fronteiras do sistema e verifique autorização no servidor.
- Nunca inclua segredos, tokens, credenciais, dados pessoais ou arquivos `.env` nos commits.
- Não execute comandos destrutivos, publique releases ou altere serviços de produção sem autorização explícita.

## Verificação

Para mudanças pequenas, rode as verificações específicas do pacote. Para mudanças maiores, defina critérios de verificação antes de implementar e execute lint, typecheck, testes e build aplicáveis.

Relate honestamente o que foi testado, o que falhou e o que não foi possível verificar.

## Estrutura

- Engine e monorepo: `src/`
- Painel Cloud: `cloud/`
- Update API: `api/`
- Instalador Windows: `setup/`
- Skills: `Skills/`
- SubAgents: `SubAgents/`
- Documentação: `docs/`

Consulte `docs/PROJECT_MAP.md` para localizar os componentes.
