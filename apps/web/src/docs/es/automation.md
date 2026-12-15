# Automatización y ajustes del bot

Reglas, comandos de barra personalizados, canales de voz temporales y apariencia del bot. Usa «Automatización y bot» en el panel o `get_automation` / `plan_automation` desde la IA.

## Reglas {#workflows}

Un desencadenante más una acción. Hasta 25.

| Desencadenante | Acciones |
|---|---|
| Entra un miembro (opcionalmente solo cuentas nuevas) | MD, publicar, enviar a revisión |
| Se asigna un rol | MD, publicar |
| Un mensaje contiene una palabra clave | Responder, publicar |
| Un ticket lleva un tiempo sin respuesta | Publicar |
| Un día y una hora cada semana (hora de Japón) | Publicar |

- Los mensajes semanales salen si el bot detecta la hora en un plazo de cinco minutos
- Las palabras clave requieren Message Content Intent; las entradas y los roles, Server Members Intent
- «Enviar a revisión» requiere tener la verificación activada

## Comandos personalizados {#commands}

Hasta 25 comandos de barra como `/rules` que responden con contenido fijo. Puedes limitarlos a roles o canales y añadir una espera.

## Canales de voz temporales {#voice}

Al entrar en un canal de voz de entrada se crea una sala personal, que se elimina al vaciarse. Puede haber hasta cinco entradas, cada una con su nombre de sala, límite y categoría.

En el chat de la sala aparecen botones para su dueño:

| Botón | Qué hace |
|---|---|
| Nombre y límite | Cambia el nombre y el límite de la sala |
| Bloquear o desbloquear | Impide que `@everyone` se conecte; los invitados y administradores aún pueden entrar |
| Ocultar o mostrar | Oculta la sala de la lista de canales o la vuelve a mostrar |
| Invitar | Deja entrar a alguien en una sala bloqueada u oculta, siempre que pueda acceder a la entrada |
| Quitar | Saca a alguien de la sala; no podrá volver |
| Transferir | Nombra dueño a otra persona |

Cuando el dueño se va, lo sustituye alguien que siga en la sala.

## Apariencia del bot {#profile}

Cambia el apodo y avatar del bot en este servidor, el color de los embeds, el idioma y las respuestas por falta de permiso o espera. Hay 8 idiomas, que se usan en los mensajes que ve todo el mundo; las respuestas que solo ve una persona usan el idioma de su Discord.
