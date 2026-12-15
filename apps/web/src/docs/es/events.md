# Eventos

Crea eventos de Discord y deja que el bot los anuncie y envíe recordatorios. Usa «Eventos» en el panel o `list_events` / `plan_server_actions` desde la IA.

## Crear eventos {#create}

- Celébralos en un canal de voz, un escenario u otro lugar (una URL o un sitio). Los eventos en otro lugar necesitan también hora de fin
- Pueden repetirse cada día, semana, dos semanas o mes. Mensual significa el mismo día de la misma semana, como el segundo viernes
- Inícialos, termínalos o elimínalos
- Mira quién pulsó «Me interesa» (`list_event_users` desde la IA)

## Anuncios y recordatorios {#notices}

El bot publica en el canal que elijas cuando se crea un evento y antes de que empiece (hasta tres recordatorios, por ejemplo un día, una hora o 10 minutos antes). Puede mencionar un rol. Desde la IA, define `events` en `plan_automation`.

- Se omiten los eventos en canales que `@everyone` no puede ver
- Los avisos muy atrasados porque el bot estaba desconectado no se envían
