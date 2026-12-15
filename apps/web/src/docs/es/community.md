# Verificación, bienvenida y roles automáticos

Cómo se recibe a los nuevos miembros. Usa «Verificación», «Bienvenida y despedida» y «Roles automáticos» en el panel, o `get_community` / `plan_community` desde la IA.

## Verificación {#verification}

Los nuevos miembros aceptan tus reglas en un panel de verificación antes de obtener acceso. Hay tres métodos:

| Método | Qué ocurre |
|---|---|
| Botón | Al pulsar el botón se otorga el rol verificado |
| Comprobación web | Una comprobación de Cloudflare Turnstile en el navegador |
| Revisión manual | El equipo aprueba o rechaza |

- **Plazo**: quien no se verifique a tiempo caduca o pasa a revisión
- **Cuentas nuevas**: las cuentas más recientes que un umbral pueden pasar a la comprobación web o a revisión
- **Raids**: cuando [Seguridad](/docs/security) detecta una entrada masiva, la verificación puede endurecerse durante un tiempo

Mantén el rol verificado separado de los roles automáticos y de libre elección, y limita lo que ven los miembros sin verificar.

## Mensajes de entrada y salida, MD de bienvenida {#welcome}

- Publica un embed en un canal cuando alguien entra o sale
- Envía un MD de bienvenida a los nuevos miembros
- Define el título, texto, color, imagen y un botón con enlace

## Roles automáticos {#roles}

- **Al entrar**: da un rol a todo el que entra
- **Panel de roles**: con botones o un menú, los miembros se añaden y quitan roles (hasta 25)

Los roles con permisos de administración y los del equipo de tickets no pueden ser automáticos.

Los roles al entrar y los mensajes de entrada y salida requieren el Server Members Intent del bot.
