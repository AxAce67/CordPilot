# Registros y moderación

Registra lo que ocurre y decide las respuestas con puntos de aviso.

## Registros {#logs}

En «Registro de actividad» del panel, elige un canal de destino y los días de retención (1–365) para cada categoría. Por defecto no se registra nada.

| Categoría | Qué registra |
|---|---|
| Mensaje | Ediciones y eliminaciones |
| Miembro | Entradas, salidas y cambios de apodo |
| Voz | Entradas, salidas y movimientos |
| Rol | Roles creados o eliminados, asignados o quitados |
| Canal | Canales creados o eliminados, cambios de permisos |
| Moderación | Aislamientos, expulsiones y baneos |
| Seguridad | Detecciones y respuestas |
| Servidor | Cambios en los ajustes del servidor |

- Guardar el contenido de los mensajes es opcional. Lo que el bot no llegó a ver no se puede mostrar
- Puedes excluir miembros, canales o roles concretos
- La retención no elimina los registros ya publicados en canales de Discord

La IA usa `get_staff` / `plan_staff` para los destinos y exclusiones.

## Puntos de aviso {#points}

En «Moderación» del panel, define qué ocurre en cada umbral de puntos:

- Avisar por MD
- Aislar (durante el tiempo indicado)
- Enviar a revisión

Consulta [Miembros](/docs/members#warnings) para registrar avisos.

## AutoMod de Discord {#automod}

Las reglas de AutoMod de Discord (palabras clave, spam, preajustes, spam de menciones, perfiles) se gestionan desde el panel o en el ServerSpec. Usa un canal privado del equipo para las alertas.

## Historial {#history}

Cada cambio hecho con CordPilot queda en el historial, y el registro de auditoría de Discord anota `CordPilot operation <ID>`, así que siempre puedes saber quién hizo qué.
