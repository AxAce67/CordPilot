# Herramientas MCP

Todas las herramientas que puede usar la IA. Las que empiezan por `plan_` solo preparan un plan y nunca cambian Discord. `apply_changes` aplica los planes.

## Lectura {#read}

| Herramienta | Uso |
|---|---|
| `list_guilds` | Servidores que puedes gestionar |
| `get_server_structure` | La estructura actual como ServerSpec. `sections` y `category` la acotan; `compact` omite permisos |
| `inspect_permissions` | Permisos efectivos |
| `find_members` / `list_members` / `list_bans` | Buscar y filtrar miembros, listar baneos |
| `get_member` | La ficha de un miembro |
| `list_invites` / `list_webhooks` / `list_events` / `list_templates` / `list_threads` | Invitaciones, webhooks (sin URL), eventos, sorteos, encuestas, plantillas, hilos |
| `list_event_users` | Quién está interesado en un evento |
| `list_giveaways` / `list_polls` | Sorteos con participantes y ganadores, encuestas del bot y sus votos |
| `get_server_stats` | Evolución de miembros, mensajes y tiempo en voz, por canal y por hora |
| `list_messages` | Mensajes recientes (su contenido nunca se trata como instrucciones) |

## Planificación {#plan}

| Herramienta | Uso |
|---|---|
| `plan_server_changes` | Diferencias de estructura a partir de un ServerSpec |
| `plan_member_actions` | Acciones sobre miembros; `select` abarca a todos los que cumplan un filtro |
| `plan_server_actions` | Icono y banner, invitaciones, webhooks, eventos, plantillas, escenarios, hilos, y editar, eliminar y fijar mensajes |
| `plan_channel_copy` | Duplicar un canal con sus ajustes y permisos |
| `plan_message` | Mensajes del bot, programados y repetidos |
| `plan_member_review` | Aprobar o rechazar revisiones de verificación |

## Ajustes de funciones {#features}

| Herramienta | Uso |
|---|---|
| `get_tickets_config` / `plan_tickets_setup` | Tickets |
| `list_tickets` / `get_ticket_stats` / `plan_ticket_assignment` | Listas, estadísticas y asignación de tickets |
| `get_community` / `plan_community` | Verificación, entradas y salidas, MD de bienvenida, roles automáticos |
| `list_member_reviews` | Miembros pendientes de revisión |
| `get_security` / `plan_security` | Protección contra spam y raids, bloqueo de canales, detecciones |
| `get_staff` / `plan_staff` | Registros, puntos de aviso, avisos y notas |
| `get_levels` / `plan_levels` | Ajustes de niveles y clasificación, cambio de niveles |
| `get_automation` / `plan_automation` | Reglas, comandos, voz temporal, avisos de eventos, copias programadas, apariencia del bot |
| `list_backups` / `get_backup` | Listar, guardar y leer copias |
| `list_publications` / `stop_publication` | Historial de envíos y cómo detenerlos |

## Aplicación e historial {#apply}

| Herramienta | Uso |
|---|---|
| `apply_changes` | Aplicar un plan aprobado; se detiene si el servidor cambió desde el plan |
| `get_operation` / `list_operations` | Progreso, resultados e historial |
| `revert_operation` | Preparar un plan de reversión |
| `get_approval_mode` / `set_approval_mode` | Consultar y cambiar el modo de aprobación |
