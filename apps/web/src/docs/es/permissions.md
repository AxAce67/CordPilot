# Permisos e intents del bot

Ajustes de Discord que necesita CordPilot.

## Posición del rol {#role-position}

Discord solo deja que un bot gestione los roles por debajo del suyo y a los miembros que los tienen. En Ajustes del servidor → Roles, coloca el rol de CordPilot por encima de los que quieras gestionar.

## Permisos del bot {#bot-permissions}

El bot oficial se invita con «Administrador». Además, CordPilot comprueba **tus** permisos en cada petición, así que la IA nunca puede hacer algo que tú no podrías.

Si lo alojas tú con menos permisos, concede los que necesiten tus funciones:

| Función | Permisos |
|---|---|
| Estructura | Gestionar roles, Gestionar canales, Ver canales |
| Miembros | Gestionar roles, Gestionar apodos, Aislar miembros, Expulsar, Banear |
| Mensajes | Enviar mensajes, Insertar enlaces, Gestionar mensajes |
| Tickets | Gestionar canales, Gestionar hilos, Crear hilos privados |
| Webhooks y emojis | Gestionar webhooks, Gestionar expresiones |
| Voz | Silenciar miembros, Mover miembros |
| Registros | Ver el registro de auditoría |

## Intents {#intents}

Actívalos en Discord Developer Portal → Bot.

| Intent | Lo usan |
|---|---|
| Server Members Intent | Listas de miembros, roles al entrar, mensajes de entrada y salida, reglas de entrada y de rol |
| Message Content Intent | Reglas por palabra clave, leer mensajes de otras personas, guardar contenido en los registros |

Reinicia el bot después de activarlos.
