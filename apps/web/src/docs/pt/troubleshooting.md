# Solução de problemas

## Um servidor não aparece na lista {#no-guild}

- Confira se o bot do CordPilot está nesse servidor
- Confira se você tem “Gerenciar servidor” nele

## Nenhuma DM chega {#no-dm}

- Nas configurações de privacidade do Discord, permita mensagens diretas de membros desse servidor
- Confira se você não bloqueou o bot do CordPilot
- Em hospedagem própria, o bot (`pnpm bot`) precisa estar rodando
- Se a aprovação de 10 minutos expirou, peça de novo à IA. As mudanças pendentes também estão em “Aprovações” no painel

## “Permissão negada” {#permission}

- Confira se o cargo que quer mudar não está acima do cargo do CordPilot
- Confira se o seu cargo está acima do que quer mudar
- Confira se você tem a permissão que está tentando conceder

## “O servidor mudou depois da prévia” {#stale}

Alguém mudou o servidor depois que o plano foi feito. Peça de novo à IA um plano a partir do estado atual.

## “Somente leitura” impede aplicar {#readonly}

Seu modo de aprovação é “Somente leitura”. Mude em “Configurações do servidor” no painel ou aplique você mesmo pelo painel.

## O cliente de IA não conecta {#connect}

- Confira se a URL é `{{mcp}}`
- Entre de novo pelo cliente (`/mcp` no Claude Code, `codex mcp login cordpilot` no Codex)
- Confira se você não o desconectou nas [configurações da conta](/dashboard/account)

## Faltam membros ou conteúdo de mensagens {#intents}

É preciso o Server Members Intent ou o Message Content Intent. Veja [Permissões e intents do bot](/docs/permissions#intents).

## Ainda com problemas {#contact}

Relate em [GitHub Issues](https://github.com/AxAce67/CordPilot/issues). Incluir o ID do servidor ou da operação ajuda. Nunca publique tokens ou URLs de webhook.
