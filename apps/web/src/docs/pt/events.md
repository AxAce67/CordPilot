# Eventos

Crie eventos do Discord e deixe o bot anunciá-los e enviar lembretes. Use “Eventos” no painel ou `list_events` / `plan_server_actions` pela IA.

## Criar eventos {#create}

- Faça em um canal de voz, em um palco ou em outro lugar (uma URL ou local). Eventos em outro lugar também precisam de horário de término
- Repita todo dia, toda semana, a cada duas semanas ou todo mês. Mensal significa o mesmo dia da mesma semana, como a segunda sexta-feira
- Inicie, encerre ou exclua
- Veja quem marcou interesse (`list_event_users` pela IA)

## Anúncios e lembretes {#notices}

O bot posta no canal que você escolher quando um evento é criado e antes de começar (até três lembretes, como um dia, uma hora ou 10 minutos antes). Pode mencionar um cargo. Pela IA, defina `events` em `plan_automation`.

- Eventos em canais que `@everyone` não vê são ignorados
- Avisos muito atrasados porque o bot estava offline não são enviados
