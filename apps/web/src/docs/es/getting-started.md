# Primeros pasos

Añade el bot oficial a tu servidor y haz tu primera petición. Lleva unos cinco minutos.

## Requisitos {#requirements}

- El permiso «Gestionar servidor» en el servidor que quieras gestionar
- Un cliente de IA compatible con MCP remoto (Claude Code, Codex, la app de Claude y otros)

## 1. Añade el bot {#invite}

Usa «Añadir a Discord» en la [página de inicio](/) y elige tu servidor.

Después abre Ajustes del servidor → Roles y sube **el rol de CordPilot por encima de los roles que debe gestionar**. Discord solo permite a los bots gestionar roles por debajo del suyo.

> ! Los roles por encima del del bot, y los miembros que los tienen, no se pueden gestionar con CordPilot.

## 2. Conecta tu cliente de IA {#connect}

Añade la URL del servidor MCP a tu cliente.

:::clients

La primera vez se abre un navegador que te pide iniciar sesión con Discord y permitir el cliente. Puedes desconectar apps cuando quieras en los [ajustes de la cuenta](/dashboard/account).

## 3. Pide algo {#first-request}

Empieza con peticiones de solo lectura para familiarizarte.

- «¿Qué servidores puedes gestionar?»
- «Resume la estructura de este servidor»
- «¿Quién puede ver #general?»

Después pide cambios.

- «Crea un canal de bienvenida para nuevos miembros»
- «Activa la protección contra spam. Elimina avalanchas y aísla 5 minutos»
- «Publica un recordatorio semanal en #announcements cada lunes a las 10:00»

## 4. Aprueba {#approve}

El bot oficial empieza en «Preguntar siempre». Cuando la IA quiere aplicar un cambio, CordPilot te envía un MD. Revísalo y pulsa «Aprobar y aplicar». Las aprobaciones caducan a los 10 minutos.

Para recibir MD, permite los mensajes directos de miembros de ese servidor. Si no llega ninguno, consulta [Solución de problemas](/docs/troubleshooting#no-dm).

## Siguiente {#next}

- [Modos de aprobación](/docs/approval-modes): cambia cuándo se te pregunta
- [Panel](/docs/dashboard): configúralo todo sin IA
- [Herramientas MCP](/docs/tools): todo lo que puede hacer la IA
