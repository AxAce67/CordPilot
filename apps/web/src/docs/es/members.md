# Miembros

Busca miembros, gestiona roles, actúa y guarda avisos y notas.

## Buscar miembros {#find}

- `find_members`: por nombre o ID
- `list_members`: filtra por rol, sin rol, fecha de entrada o bots
- `get_member`: la ficha de un miembro (roles, aislamiento, puntos, avisos y notas, detecciones, tickets, acciones)

Listar miembros requiere el Server Members Intent del bot.

## Acciones {#actions}

`plan_member_actions` prepara:

- Añadir y quitar roles, apodos
- Aislamientos, expulsiones, baneos y desbaneos
- Silenciar, mover y desconectar en voz
- Purgar miembros inactivos

Con `select` se incluye a todos los que cumplan un filtro. Los afectados quedan **fijados al crear el plan** y solo se actúa sobre ellos. El propietario, el propio bot y quienes no puedas gestionar por jerarquía se excluyen automáticamente.

## Avisos y notas {#warnings}

- Los **avisos** llevan puntos y una caducidad opcional, y se pueden enviar al miembro por MD
- Las **notas** son solo para el equipo y nunca se muestran al miembro
- Cuando los puntos activos alcanzan un umbral, CordPilot actúa solo (MD, aislamiento o revisión). Define los umbrales en «Moderación» del panel
- Anular un aviso no levanta las restricciones ya aplicadas

La IA usa `get_staff` / `plan_staff`.

## Revisión de verificación {#review}

Si la verificación usa revisión manual, `list_member_reviews` muestra los pendientes y `plan_member_review` prepara aprobaciones o rechazos. Estas decisiones son cambios de gran impacto.
