# Modos de aprobación

Cuánto revisas antes de que se apliquen los cambios de la IA. El ajuste es **por usuario y por servidor** y solo afecta a las peticiones de clientes de IA. Los cambios que haces tú en el panel nunca necesitan aprobación.

## Los cuatro modos {#modes}

| Modo | Consultar y planificar | Cambios habituales | Cambios de gran impacto |
|---|---|---|---|
| **Solo lectura** | Sí | No | No |
| **Preguntar siempre** (recomendado) | Sí | Aprobación por MD | Aprobación por MD |
| **Automático** | Sí | Se aplican | Aprobación por MD |
| **Acceso completo** | Sí | Se aplican | Se aplican |

El bot oficial empieza en «Preguntar siempre». La versión local (con tu propio token de bot) empieza en «Acceso completo».

## Cambios de gran impacto {#high-impact}

En «Automático», estos cambios difíciles de deshacer o de amplio alcance siguen necesitando aprobación:

- Eliminar canales, roles, emojis, mensajes, etc.
- Baneos, expulsiones, aislamientos, purgas, decisiones de verificación, avisos y notas
- Cambios de permisos de roles y canales, y asignación de roles con permisos de mucho poder
- Orden de roles, ajustes generales del servidor, AutoMod e incorporación
- Anuncios, bloqueos y canales trampa
- Ajustes de verificación, seguridad, registros y automatización
- Cambios del modo de aprobación

## Cambiar el modo {#change}

- **Panel**: elige un servidor y ve a Ajustes del servidor → Permisos de la IA
- **Desde la IA**: pide «Pon mi modo de aprobación en Preguntar siempre» (`set_approval_mode`)

Hacerlo **más estricto** surte efecto al momento. Hacerlo **más permisivo** siempre requiere aprobación por MD, así que la IA no puede pasar primero a Acceso completo para saltarse las aprobaciones.

## Aprobar por MD {#dm}

- El MD muestra los cambios con los botones «Aprobar y aplicar» y «Rechazar»
- Solo puede pulsarlos quien hizo la petición
- Caducan a los 10 minutos. Vuelve a pedírselo a la IA para crear otro plan
- Los cambios pendientes también aparecen en «Aprobaciones» del panel

> ! Acceso completo aplica baneos y eliminaciones sin preguntar. Úsalo solo con clientes de confianza y en tareas que conozcas bien.
