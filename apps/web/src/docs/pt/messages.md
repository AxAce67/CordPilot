# Mensagens e envios

Envie, agende e repita mensagens como o bot.

## Enviar {#send}

Use “Mensagens” no painel ou `plan_message` pela IA.

- Texto e embeds (título, descrição, cor, imagem, campos)
- Botões de link
- Qualquer canal ou tópico como destino

**Por padrão, menções não notificam.** Ative explicitamente para avisar `@everyone` ou um cargo.

## Agendamento e repetição {#schedule}

- Agende data e horário. O painel usa o horário local do seu dispositivo
- Repetições diárias e semanais rodam a cada 24 ou 168 horas
- `list_publications` mostra o histórico e os próximos envios; `stop_publication` para os futuros

Se o Discord tiver um problema temporário, o envio repetido passa para a próxima execução.

> Em instalações próprias, a API (`pnpm api`) ou o MCP local precisa estar rodando para enviar postagens agendadas.

## Revisar um plano {#revise}

Abra um plano pelo “Histórico” no painel para ajustá-lo. Cada ajuste cria um novo plano e mantém o original.

## Outras ações {#other}

`plan_server_actions` também edita e exclui mensagens enviadas (em massa quando possível), fixa mensagens e cria, edita ou exclui tópicos.

## Webhooks {#webhooks}

No bot oficial, URLs de webhook vão para suas DMs e nunca aparecem na conversa com a IA. A versão local mostra na conversa.
