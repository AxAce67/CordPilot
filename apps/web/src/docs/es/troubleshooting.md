# Solución de problemas

## Falta un servidor en la lista {#no-guild}

- Comprueba que el bot de CordPilot está en ese servidor
- Comprueba que tienes «Gestionar servidor» allí

## No llega ningún MD {#no-dm}

- En los ajustes de privacidad de Discord, permite los mensajes directos de miembros de ese servidor
- Asegúrate de no haber bloqueado el bot de CordPilot
- Si lo alojas tú, el bot (`pnpm bot`) debe estar en marcha
- Si caducó la aprobación de 10 minutos, vuelve a pedírselo a la IA. Los cambios pendientes también están en «Aprobaciones» del panel

## «Permiso denegado» {#permission}

- Comprueba que el rol que quieres cambiar no está por encima del de CordPilot
- Comprueba que tu rol está por encima del que quieres cambiar
- Comprueba que tienes el permiso que intentas conceder

## «El servidor cambió tras la vista previa» {#stale}

Alguien cambió el servidor después de crear el plan. Vuelve a pedir a la IA un plan a partir del estado actual.

## «Solo lectura» impide aplicar {#readonly}

Tu modo de aprobación es «Solo lectura». Cámbialo en «Ajustes del servidor» del panel o aplica tú desde el panel.

## El cliente de IA no se conecta {#connect}

- Comprueba que la URL es `{{mcp}}`
- Vuelve a iniciar sesión desde el cliente (`/mcp` en Claude Code, `codex mcp login cordpilot` en Codex)
- Comprueba que no lo has desconectado en los [ajustes de la cuenta](/dashboard/account)

## Faltan miembros o contenido de mensajes {#intents}

Se necesita Server Members Intent o Message Content Intent. Consulta [Permisos e intents del bot](/docs/permissions#intents).

## Sigue sin funcionar {#contact}

Infórmanos en [GitHub Issues](https://github.com/AxAce67/CordPilot/issues). Ayuda incluir el ID del servidor o de la operación. Nunca publiques tokens ni URL de webhooks.
