# Seguridad

Detecta spam y raids y responde automáticamente. Usa «Seguridad» en el panel o `get_security` / `plan_security` desde la IA.

## Detecciones {#rules}

| Regla | Detecta | Respuestas |
|---|---|---|
| Canal trampa | Mensajes en un canal dedicado donde no se debe escribir | Vigilar, eliminar, aislar, expulsar, banear |
| Spam | Ráfagas o mensajes idénticos repetidos | Vigilar, eliminar, aislar |
| Menciones | Muchas menciones en un mensaje | Vigilar, eliminar, aislar |
| Invitaciones | Enlaces de invitación de Discord | Vigilar, eliminar, aislar |
| Enlaces peligrosos | Enlaces a dominios de tu lista de bloqueo | Vigilar, eliminar, aislar |
| Raids | Muchas entradas en poco tiempo | Vigilar, aislar |
| Cuentas nuevas | Entradas de cuentas muy recientes | Vigilar, aislar |
| Bots | Se añade un bot | Vigilar, expulsar |
| Cambios masivos | Una persona hace muchos cambios (como eliminaciones) muy rápido | Vigilar |

Cada regla tiene umbrales ajustables (mensajes por segundos, antigüedad de la cuenta en horas, etc.).

## Empieza vigilando {#monitor}

Pon primero las reglas en «Vigilar» y revisa las detecciones antes de automatizar. Una respuesta automática se ejecuta en cada detección sin aprobación.

## Alertas y exclusiones {#alerts}

- Envía las detecciones a un canal privado del equipo
- Excluye roles, miembros o canales concretos
- Elige si avisar por MD a los afectados y si eliminar los mensajes detectados

## Bloqueo de canales {#lockdown}

Durante un raid, impide que `@everyone` escriba en los canales elegidos. Los administradores y miembros con permiso explícito pueden seguir escribiendo. Desbloquea desde la misma pantalla para restaurar los permisos.
