# Mapa da source

| Quero alterar… | Comece em… | Observe também… |
|---|---|---|
| Comandos e argumentos da CLI | `src/packages/cli/` | `src/packages/server/`, `src/packages/tui/` |
| Interface Desktop | `src/packages/desktop/` | `src/packages/app/` |
| Interface web compartilhada | `src/packages/app/` | `src/packages/ui/` |
| Interface do terminal | `src/packages/tui/` | `src/packages/cli/` |
| Execução de ferramentas e sessões | `src/packages/core/` | `src/packages/schema/` |
| Provedores e protocolos de IA | `src/packages/ai/` | testes e snapshots do pacote |
| Contratos e schemas | `src/packages/schema/` ou `src/packages/protocol/` | `src/packages/client/` |
| Plugins | `src/packages/plugins/` e `src/packages/plugin/` | documentação da API |
| Instalação Windows | `setup/scripts/` | `setup/payload/`, atalhos `.bat` |
| Skills | `Skills/` | `setup/payload/Skills/`, validador |
| SubAgents | `SubAgents/` | `setup/payload/SubAgents/` |
| Painel remoto | `cloud/app/` | `cloud/lib/`, `cloud/db/` |
| API de atualização | `api/` | `api/manifest.json`, workflow |
| Documentação | `docs/` | READMEs locais |

## Convenções

- Cada pacote mantém sua lógica dentro da própria pasta.
- Prefira APIs públicas/exportadas em vez de imports de caminhos internos.
- Coloque testes perto do código seguindo o padrão do pacote.
- Não edite arquivos gerados manualmente; use o comando de geração correspondente.
- Ao alterar contratos, atualize consumidores e documentação na mesma mudança.
- Não crie abstrações sem uso real ou fronteira clara de responsabilidade.

Não versione dependências, caches, builds, relatórios locais, tokens, arquivos `.env` ou dados de usuário. Consulte os arquivos `.gitignore` da raiz e de `src/`.
