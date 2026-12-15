# Mensajes y envíos

Envía, programa y repite mensajes como el bot.

## Enviar {#send}

Usa «Mensajes» en el panel o `plan_message` desde la IA.

- Texto y embeds (título, descripción, color, imagen, campos)
- Botones con enlace
- Cualquier canal o hilo como destino

**Las menciones no notifican por defecto.** Actívalas expresamente para avisar a `@everyone` o a un rol.

## Programación y repeticiones {#schedule}

- Programa para una fecha y hora. El panel usa la hora local de tu dispositivo
- Las repeticiones diarias y semanales se ejecutan cada 24 o 168 horas
- `list_publications` muestra el historial y los próximos envíos; `stop_publication` detiene los futuros

Si Discord tiene un problema temporal, un envío repetido pasa a la siguiente ejecución.

> En instalaciones propias, la API (`pnpm api`) o el MCP local deben estar en marcha para enviar los mensajes programados.

## Revisar un plan {#revise}

Abre un plan desde «Historial» en el panel para modificarlo. Cada modificación crea un plan nuevo y deja el original como está.

## Otras acciones {#other}

`plan_server_actions` también edita y elimina mensajes enviados (en bloque si es posible), los fija, y crea, edita o elimina hilos.

## Webhooks {#webhooks}

En el bot oficial, las URL de webhooks se envían a tus MD y nunca aparecen en la conversación con la IA. La versión local las muestra en la conversación.
