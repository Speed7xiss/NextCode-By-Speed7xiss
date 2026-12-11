# Checklist de publicação comunitária

Use este checklist antes de divulgar uma nova versão ou pedir contribuições externas.

## Repositório
- [ ] README principal explica propósito, requisitos e primeiros passos.
- [ ] Mapa de pastas e arquitetura estão atualizados.
- [ ] CONTRIBUTING e SECURITY estão acessíveis.
- [ ] Instruções de agentes não contêm prompts de identidade, instruções para ignorar controles ou conteúdo privado.
- [ ] Backups locais, dumps, logs e arquivos temporários foram removidos.

## Segredos e privacidade
- [ ] Nenhum token, chave, cookie, senha, URL privada ou credencial foi commitado.
- [ ] Exemplos usam placeholders.
- [ ] Logs e relatórios não expõem dados pessoais.
- [ ] Variáveis obrigatórias estão documentadas em arquivos `.env.example`.

## Licenças e atribuição
- [ ] A licença geral do repositório foi decidida e publicada na raiz.
- [ ] Licenças de código upstream e dependências foram preservadas.
- [ ] Avisos de copyright não foram removidos.
- [ ] Assets, fontes, ícones e modelos têm origem/licença documentadas.

## Build e release
- [ ] Engine instala dependências a partir de um clone limpo.
- [ ] CLI e Desktop compilam no ambiente suportado.
- [ ] Cloud passa typecheck e build.
- [ ] API de atualização responde com manifesto válido.
- [ ] SHA-256 do artefato publicado foi recalculado e conferido.
- [ ] Instalador foi testado em uma VM Windows limpa.
- [ ] Atualização e rollback foram testados.
- [ ] Release notes descrevem mudanças e limitações conhecidas.

## Funcionalidades remotas
- [ ] OAuth foi testado com conta de teste.
- [ ] Autorização por perfil foi testada contra acesso cruzado.
- [ ] Agente Desktop/CLI executa tarefa real ponta a ponta.
- [ ] Cancelamento, falha, reconexão e timeout foram testados.
- [ ] Artefatos são privados, temporários e autorizados por perfil.
- [ ] Bots têm allowlist e não executam comandos arbitrários.

## Aprovação
- [ ] Todas as caixas aplicáveis foram verificadas.
- [ ] O que não foi testado está declarado explicitamente.
- [ ] O mantenedor aprovou a publicação.
