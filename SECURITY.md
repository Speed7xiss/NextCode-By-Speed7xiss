# Segurança

O NextCode pode executar ferramentas, processos e operações em arquivos do projeto. Trate prompts, arquivos, plugins, MCPs, Skills e SubAgents como entradas potencialmente não confiáveis.

## Reportar vulnerabilidades

Não publique detalhes de uma vulnerabilidade ainda não corrigida em uma issue pública. Use o canal privado de segurança do GitHub deste repositório. Inclua versão/commit, impacto observado, passos mínimos de reprodução e evidências com tokens/dados pessoais removidos.

## Modelo de segurança

- A confirmação de ferramentas na interface é uma proteção de fluxo, não um sandbox.
- Não execute projetos desconhecidos na máquina principal.
- Para avaliar código não confiável, use uma VM ou container descartável e sem credenciais pessoais.
- Proteja servidor local e endpoints remotos com autenticação e TLS.
- Restrinja permissões de plugins, MCPs, Skills e SubAgents ao mínimo necessário.
- Nunca compartilhe tokens de Discord, chaves de provedores, cookies, credenciais de banco ou segredos de sessão.
- Segredos devem ficar fora do Git e ser rotacionados imediatamente se forem expostos.

## Divulgação responsável

Dê ao mantenedor tempo para reproduzir, avaliar e corrigir o problema antes de divulgar detalhes técnicos publicamente.
