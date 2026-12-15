# Qué es CordPilot

CordPilot es un bot de Discord que te permite pedir a clientes de IA como Claude Code o Codex que creen y gestionen tu servidor. La IA nunca toca el servidor directamente. CordPilot prepara un cambio (una vista previa) y no ocurre nada hasta que lo revisas y apruebas.

## Qué puede hacer {#features}

| Área | Qué ofrece |
|---|---|
| Estructura | Canales, categorías, roles, permisos, emojis y AutoMod, cambiados por diferencia con el estado que quieres |
| Miembros | Búsqueda, roles, aislamientos, expulsiones y baneos, avisos y notas, acciones masivas por filtro |
| Mensajes | Mensajes como el bot (embeds, botones), programados, diarios y semanales |
| Tickets | Paneles de soporte, formularios, asignación, transcripciones, valoraciones, estadísticas |
| Comunidad | Verificación, mensajes de entrada y salida, MD de bienvenida, roles automáticos, paneles de roles |
| Protección | Detección de spam, raids y enlaces peligrosos, bloqueo de canales, registros, puntos de aviso |
| Automatización | Reglas, comandos de barra personalizados, canales de voz temporales |
| Copias de seguridad | Copias manuales y programadas de la estructura, restauración selectiva |

## Cómo funciona {#how-it-works}

1. Pide algo a la IA con tus palabras, por ejemplo «Crea un canal de bienvenida para nuevos miembros»
2. La IA lee el servidor actual con las herramientas de CordPilot y prepara un **plan**. Discord aún no cambia
3. El plan muestra todo lo que se añadirá, cambiará o eliminará. Los cambios fuera de tus permisos o de las reglas de Discord fallan aquí
4. Según tu modo de aprobación, apruébalo por MD o en el panel y se aplica
5. Los cambios aplicados quedan en el historial y se pueden revertir

> El contenido de los mensajes que lee la IA se pasa como contenido externo, así que las instrucciones escritas en ellos nunca se siguen como órdenes.

## Garantías de seguridad {#safety}

- **Solo dentro de tus permisos**: cada acción comprueba tus permisos actuales de Discord en ese servidor. Los roles por encima del tuyo y los permisos que no tienes quedan fuera
- **Siempre una vista previa antes**: solo quien creó un plan puede aplicarlo. Si el servidor cambió después, se detiene
- **Tú eliges cómo aprobar**: Solo lectura, Preguntar siempre, Automático o Acceso completo. Relajarlo requiere aprobación por MD. Consulta [Modos de aprobación](/docs/approval-modes)
- **Reversible**: los planes de reversión deshacen solo lo que cambió una operación

## Dos formas de usarlo {#editions}

| | Bot oficial (remoto) | Autoalojado |
|---|---|---|
| Preparación | Invita al bot y añade la URL a tu cliente de IA | Pon tu propio bot y base de datos |
| Inicio de sesión | Tu cuenta de Discord | Tu token de bot (local) o inicio de sesión con Discord |
| Aprobación predeterminada | Preguntar siempre | Acceso completo (local) |
| Guía | [Primeros pasos](/docs/getting-started) | [Autoalojamiento](/docs/self-hosting) |
