# Estado das funcionalidades

Este documento diferencia componentes existentes de integrações que ainda exigem validação ponta a ponta. Atualize-o junto com cada release.

| Área | Local | Como validar |
|---|---|---|
| Engine CLI | `src/packages/cli` | executar em desenvolvimento e testar comandos |
| Desktop Electron | `src/packages/desktop` | build e smoke test no Windows |
| UI compartilhada | `src/packages/app` | testes do pacote e navegação |
| Instalador Windows | `setup/` | VM limpa: instalar, atualizar e desinstalar |
| Update API | `api/` | manifesto, hash e download real |
| Login e painel Cloud | `cloud/` | fluxo OAuth e endpoints autenticados |
| Fila de tarefas remotas | `cloud/app/api/v1/jobs` | persistência e autorização |
| Agente remoto Desktop/CLI | integração com o engine | teste ponta a ponta em dispositivo pareado |
| Artefatos de tarefas | Cloud storage/API | upload, autorização, expiração e download |
| Bots do Discord | adaptador/worker | conexão persistente, allowlist e comandos |

Uma rota HTTP ou botão no painel não prova que a funcionalidade está completa. Para marcar uma área como pronta, valide o fluxo real, incluindo falhas, permissões e recuperação.
