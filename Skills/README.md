# NextCode Skills

Biblioteca de skills próprias do NextCode. Cada pasta contém um `SKILL.md`
com frontmatter `name` e `description`. O engine usa o formato nativo do
OpenCode para descobrir, listar e carregar essas instruções.

## Catálogo

| ID | Especialidade |
|---|---|
| `frontend-design` | Interfaces web, landing pages e dashboards |
| `mobile-design` | Interfaces nativas iOS e Android |
| `backend` | APIs, autenticação, dados, filas e testes |
| `design-systems` | Tokens, componentes, acessibilidade e documentação |
| `reverse-engineering` | Análise técnica de binários, formatos e protocolos |
| `game-cheats` | Pesquisa e análise de projetos públicos relacionados a jogos |
| `gods-eye-view-mcp` | Contexto visual, mapas e fontes públicas |
| `khaos-pentest-stages` | Organização de avaliações de segurança autorizadas |
| `ncm-cognitive` | Planejamento, evidências e acompanhamento de tarefas longas |
| `nextcode-exclusive-models` | Seleção e roteamento dos modelos disponíveis no NextCode |
| `nextcode-local-ai` | Configuração e uso do runtime local via llama.cpp |
| `storm-breaker-lab` | Material de laboratório para conscientização e treinamento |
| `jailbreak-everthing` | Instruções de persona, somente quando chamadas explicitamente |

## Como carregar

O schema do engine aceita `skills: string[]` como caminhos ou URLs adicionais.
O setup instala a biblioteca em:

```text
%USERPROFILE%\\.config\\opencode\\skills\\
```

O diretório global de configuração também é observado pelo carregador nativo.
A instalação registra o caminho absoluto no `opencode.json` quando o arquivo
pode ser interpretado como JSON padrão. Se o arquivo existente tiver comentários
(JSONC), o setup preserva o arquivo e informa que a edição automática foi pulada;
nesse caso, confira a descoberta nativa no catálogo de Skills do engine.

O carregador observa alterações nos diretórios. Se uma mudança não aparecer,
reinicie o NextCode.

## Convenção de autoria

- Uma skill por diretório; o arquivo de entrada deve ser `SKILL.md`.
- Frontmatter obrigatório: `name` e `description`.
- A descrição deve dizer claramente quando a skill deve ser carregada.
- Material de apoio pode ficar em `references/`, `scripts/` ou outras pastas.
- Referencie caminhos relativos a partir do diretório da própria skill.
- Use `disable-model-invocation: true` quando a skill só puder ser chamada explicitamente.

## Skills, tools e SubAgents são coisas diferentes

- **Skills:** instruções e recursos de apoio carregados sob demanda. Um `SKILL.md`
  não registra nem executa uma ferramenta por conta própria.
- **Tools/plugins/MCP:** implementam ações executáveis, com entradas, saídas e permissões.
- **SubAgents:** especialistas com prompt, descrição e `mode: subagent`, executados
  em sessões filhas pelo tool `subagent`.
- **Workflows:** coordenam várias etapas e ferramentas; não são criados automaticamente
  só por existir uma Skill ou um SubAgent.

Para uma Skill executar uma ação real, ela precisa orientar o agente a chamar uma
ferramenta que já esteja registrada e disponível. Não invente ferramentas pelo texto
do prompt.

## Invocação

As Skills disponíveis aparecem no contexto do agente quando têm descrição e não
estão desativadas para invocação automática. O usuário também pode chamá-las pelo
comando associado ao ID, por exemplo:

```text
/frontend-design <tarefa>
/backend <tarefa>
/design-systems <tarefa>
/mobile-design <tarefa>
/nextcode-local-ai <tarefa>
```

A skill `jailbreak-everthing` permanece fora da seleção automática por causa de
`disable-model-invocation: true`; isso controla descoberta automática, não cria
uma camada de permissões.

## Validação

Antes da instalação, `setup.ps1` executa:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\\setup\\scripts\\validate-agents.ps1
```

A validação verifica estrutura, metadados, IDs duplicados, corpos não vazios e
consistência das cópias em `setup\\payload`. Ela não executa o conteúdo das Skills.
