# Copias de seguridad y restauración

Guarda roles, categorías, canales y permisos, y restaura solo lo que necesites si algo falla.

## Guardar {#save}

- **A mano**: «Copias de seguridad» en el panel o `list_backups` desde la IA
- **Programadas**: diarias o semanales (la semana empieza el lunes, UTC), con 1–30 copias. Se guardan mientras el bot está en marcha

Solo se guarda la estructura. No incluye mensajes, miembros ni ajustes de funciones de CordPilot.

## Restaurar {#restore}

Lee una copia con `get_backup` y pasa a `plan_server_changes` solo las partes que quieras recuperar. Restaurar añade y actualiza; no elimina nada de lo que existe.

## Copiar a otro servidor {#template}

Una copia sirve como plantilla para otro servidor. Se omiten los ID y los permisos de miembros concretos.
