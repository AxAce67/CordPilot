# Tickets

Un servicio de soporte para tu servidor. Cuando un miembro pulsa un botón del panel, CordPilot abre un canal o hilo que solo ven esa persona y tu equipo.

## Ajustes {#config}

| Ajuste | Significado |
|---|---|
| Tipos | «Soporte», «Informar de un error», etc. Hasta 5 como botones, 25 como menú |
| Modo | Un canal privado (en una categoría) o un hilo privado (en un canal) |
| Roles del equipo | Roles que atienden ese tipo. Al menos uno |
| Formulario | Hasta 5 preguntas antes de abrir, cortas o de párrafo |
| Nombre | Un número como `ticket-0042` o el nombre del usuario |
| Cierre automático | Se cierra tras estas horas sin actividad (0 = no) |
| Eliminar | Se elimina estas horas después de cerrarse |
| Transcripción | Se envía por MD a quien lo abrió al cerrar, o se guarda en un canal de registro |
| Valoración | Pide por MD a quien lo abrió una valoración de 1 a 5 tras cerrar |

Los paneles pueden mostrar un banner, los tickets abiertos y el tiempo medio de primera respuesta. La IA usa `get_tickets_config` / `plan_tickets_setup`.

## Comandos dentro de un ticket {#commands}

| Comando | Qué hace |
|---|---|
| `/ticket claim` / `unclaim` | Atender o dejar de atender el ticket |
| `/ticket close` | Cerrar con un motivo |
| `/ticket closerequest` | Preguntar a quien lo abrió si está resuelto |
| `/ticket reopen` | Reabrir |
| `/ticket add` / `remove` | Añadir o quitar a un miembro |
| `/ticket rename` | Cambiar el nombre |
| `/ticket transcript` | Obtener la transcripción |
| `/ticket delete` | Eliminar |

## Listas y estadísticas {#stats}

«Tickets» en el panel, o `list_tickets` / `get_ticket_stats`, muestran estado, asignación, tiempos de primera respuesta y valoraciones. `plan_ticket_assignment` te asigna un ticket o lo libera.

> Las transcripciones se envían a canales de registro de Discord y por MD. Informa a tus miembros de cómo se tratan los registros de tickets.
