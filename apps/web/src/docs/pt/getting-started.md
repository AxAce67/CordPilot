# Primeiros passos

Adicione o bot oficial ao seu servidor e faça o primeiro pedido. Leva uns cinco minutos.

## Requisitos {#requirements}

- A permissão “Gerenciar servidor” no servidor que quer gerenciar
- Um cliente de IA compatível com MCP remoto (Claude Code, Codex, o app do Claude e outros)

## 1. Adicione o bot {#invite}

Use “Adicionar ao Discord” na [página inicial](/) e escolha o servidor.

Depois abra Configurações do servidor → Cargos e mova **o cargo do CordPilot para cima dos cargos que ele deve gerenciar**. O Discord só deixa bots gerenciarem cargos abaixo do deles.

> ! Cargos acima do cargo do bot, e membros que os têm, não podem ser gerenciados pelo CordPilot.

## 2. Conecte seu cliente de IA {#connect}

Adicione a URL do servidor MCP ao seu cliente.

:::clients

Na primeira vez, um navegador abre pedindo para entrar com o Discord e permitir o cliente. Você pode desconectar apps quando quiser nas [configurações da conta](/dashboard/account).

## 3. Peça algo {#first-request}

Comece com pedidos só de leitura para pegar o jeito.

- “Quais servidores você pode gerenciar?”
- “Resuma a estrutura deste servidor”
- “Quem pode ver #general?”

Depois peça mudanças.

- “Crie um canal de boas-vindas para novos membros”
- “Ative a proteção contra spam. Exclua floods e aplique 5 minutos de castigo”
- “Poste um lembrete semanal em #announcements toda segunda às 10h”

## 4. Aprove {#approve}

O bot oficial começa em “Sempre perguntar”. Quando a IA quer aplicar uma mudança, o CordPilot manda uma DM. Confira e aperte “Aprovar e aplicar”. As aprovações expiram em 10 minutos.

Para receber DMs, permita mensagens diretas de membros desse servidor. Se nada chegar, veja [Solução de problemas](/docs/troubleshooting#no-dm).

## Próximos passos {#next}

- [Modos de aprovação](/docs/approval-modes): mude quando você é consultado
- [Painel](/docs/dashboard): configure tudo sem IA
- [Ferramentas MCP](/docs/tools): tudo o que a IA pode fazer
