# SubAgents do NextCode

Cada arquivo Markdown representa um agente especializado. O nome do arquivo (sem
`.md`) é o ID; o frontmatter precisa conter `description` e `mode: subagent`.
O restante do arquivo é o prompt de sistema do especialista.

## Catálogo

| ID | Especialidade |
|---|---|
| `programador` | Programação geral e implementação |
| `tarefas-dia-a-dia` | Organização, planejamento e tarefas rotineiras |
| `backend` | APIs, serviços, dados e testes de servidor |
| `frontend` | Interfaces web, componentes e acessibilidade |
| `design` | Identidade visual e sistemas de design |
| `file-reader` | Leitura e triagem de arquivos e documentos |
| `memory` | Organização de contexto e registros de sessão |
| `ncm` | Planejamento, evidências e acompanhamento de tarefas |
| `vision` | Interpretação de imagens, capturas e diagramas |
| `reporting` | Relatórios técnicos e documentação |
| `validation` | Verificação de resultados e evidências |
| `reverse-engineering` | Análise de binários e formatos |
| `game-cheats-researcher` | Pesquisa e classificação de projetos públicos de jogos |
| `cheats` | Especialista de modificação e análise de jogos |
| `recon` | Inventário e reconhecimento em avaliações autorizadas |
| `enumeration` | Levantamento de superfície em avaliações autorizadas |
| `authentication` | Revisão de autenticação e ciclo de sessão |
| `authorization` | Revisão de permissões e controle de acesso |
| `vuln` | Análise de configurações e possíveis vulnerabilidades |
| `fuzzing` | Testes controlados de robustez de entradas |
| `exploitation` | Análise de validação em laboratório autorizado |
| `pivot` | Análise de conectividade em ambientes autorizados |
| `osint-globe` | Contexto geográfico e fontes públicas |

## Como o NextCode carrega os agentes

O engine mantém compatibilidade com o formato de agentes do OpenCode:

- Configuração global: `%USERPROFILE%\.config\opencode\opencode.json`.
- Diretório global dos agentes: `%USERPROFILE%\.config\opencode\agent\`.
- Cada arquivo de agente é instalado nesse diretório; subpastas também são preservadas.
- O watcher de configuração recarrega alterações. Se não recarregar, reinicie o NextCode.

Os arquivos desta pasta são a fonte editável. Não edite apenas a cópia global:
altere o repositório e execute novamente `setup.bat`.

## Chamar um SubAgent

O agente principal usa a ferramenta `subagent` com o ID exato do catálogo.
O agente precisa estar disponível no diretório global e ter `mode: subagent`.
Para tarefas independentes, pode ser iniciado em segundo plano; tarefas dependentes
devem aguardar o resultado do especialista antes de continuar.

## Validação

Antes da instalação, o setup executa:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\setup\scripts\validate-agents.ps1
```

A validação verifica frontmatter, corpo não vazio, IDs duplicados e consistência
entre as pastas de origem e `setup\payload`. Ela não executa o conteúdo dos agentes.
