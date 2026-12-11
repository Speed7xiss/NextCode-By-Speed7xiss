# NextCode — pasta da comunidade

Esta pasta é tudo que você precisa para instalar, diagnosticar e atualizar o NextCode.
Não precisa buildar nada, não precisa Ollama, não precisa chave de API.

Discord: https://discord.gg/ZbXw82pjfG

## Começando

1. Extraia o zip num caminho simples, por exemplo `C:\NextCode`
   (evite pastas com acentos).
2. Abra a pasta `setup`.
3. Dê **duplo clique em `1 - INSTALAR.bat`**.

Se você recebeu **só a pasta `setup`**, também funciona: a subpasta `payload`
contém as instruções do projeto, as skills e os subagents, e o instalador baixa o engine da
release pública. O que não vem nela é o app desktop (`NextCode.exe`) — para isso
é preciso o zip completo.

O instalador faz, sozinho:

- instala o WebView2 se faltar
- instala o Cloudflare WARP se faltar (pode aparecer uma tela do Windows pedindo permissão)
- instala o `opencode` global, o `AGENTS.md`, as skills e os subagents
- escolhe o modelo exclusivo padrão
- corrige o proxy local e grava a URL da API de atualização
- testa tudo e mostra o resultado

Depois abra `build\NextCode.exe`.

## Botões

Use só os três botões numerados. O resto está dentro de `scripts\` e é
interno — não precisa abrir.

| Arquivo | O que faz |
|---|---|
| `1 - INSTALAR.bat` | instalação completa, uma vez |
| `2 - ATUALIZAR.bat` | baixa a versão nova, valida o hash e troca o engine |
| `3 - DIAGNOSTICO.bat` | verifica conectividade, proxy, certificados e API; aplica correções suportadas |
| `4 - MODELO LOCAL.bat` | opcional: instala IA local com llama.cpp (sem Ollama) |

Para só consultar a versão sem baixar nada:

```
2 - ATUALIZAR.bat -Check
```

## Modelos

Os modelos exclusivos aparecem no seletor do app dentro de **OpenCode Free**:
Hy4 Flash Free, DeepSeek V4.1 Flash Free, MiMo-v2.6 Flash Free, Beam Free,
Big Pickle, Flint 40B Free, Iceman Free, Nemotron 3.5 Lightning Free,
Nemotron 3.5 Super VL Free, Seaglass Alpha Free e Tidepool Alpha Free.

O grupo **Ollama** é local e não é usado — pode ignorar. Para visão, escolha
**Nemotron 3.5 Super VL Free** e marque como padrão pela estrela no seletor.

Se quiser uma IA local, sem Ollama, rode `4 - MODELO LOCAL.bat -Check`
para ver o plano e depois `4 - MODELO LOCAL.bat`. Ele instala o llama.cpp,
baixa um GGUF e registra `local/nextcode-local`. Ao abrir o NextCode, o desktop
inicia o servidor local automaticamente e o encerra ao fechar o app. Troque o
modelo com `-Model "org/repo-GGUF"` e use `-Gpu` se tiver placa NVIDIA. O default
continua sendo o modelo exclusivo até você usar `-SetDefault` ou escolhê-lo no seletor.

## Memória adaptativa

O NextCode ativa `opencode-mem@3` durante a instalação. Ele salva memórias do projeto e um perfil de preferências entre sessões, faz captura automática quando a conversa fica ociosa e recupera contexto relevante depois. O banco e os embeddings ficam locais; a captura automática usa o modelo/provedor selecionado no OpenCode, então o conteúdo necessário para resumir sessões é enviado a esse provedor. O painel local fica em `http://127.0.0.1:4747`.

## Limites e provedores

Os limites de uso são definidos pelo provedor/modelo conectado. O NextCode não garante uso ilimitado nem deve ser usado para contornar limites, controles de acesso ou políticas de terceiros. Se um provedor bloquear uma solicitação, consulte a documentação oficial dele ou selecione outro provedor disponível na sua conta.

O WARP/proxy, quando configurado, é uma opção de conectividade de rede. Ele não aumenta cotas nem garante acesso a serviços de terceiros.

## Atualização

A API de versão é `https://nextcode-by-speed7xiss.onrender.com/manifest.json`.
O `2 - ATUALIZAR.bat` compara com a versão local, baixa o engine da release do
GitHub, confere o SHA-256 e só então substitui. Se algo falhar, o engine
anterior é restaurado.

Logs e backup ficam em `backup\`:

- `autoupdate.log` — histórico de atualizações
- `opencode-cli-<versao>.exe` — engine anterior
- `autoupdate-state.json` — última versão aplicada

## Erros comuns

- `ECONNREFUSED` no Updates: verifique se o serviço local de proxy está ativo e se a porta configurada corresponde à configuração do cliente.
- `CF_HAPPY_EYEBALLS_MITM_FAILURE`: verifique a configuração de certificados e a documentação oficial do provedor de rede antes de alterar o armazenamento de certificados do Windows.
- Problemas de conectividade: rode `3 - DIAGNOSTICO.bat`, revise o relatório e consulte a documentação do provedor/rede. Os limites e controles de acesso dos serviços de terceiros continuam valendo.
