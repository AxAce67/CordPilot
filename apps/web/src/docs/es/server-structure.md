# Estructura del servidor

Describe los canales, categorías, roles y permisos como **el estado que quieres (un ServerSpec)** y CordPilot cambia solo la diferencia.

## Proceso {#flow}

1. La IA lee la estructura actual con `get_server_structure`
2. Escribe un spec con las partes que quieres cambiar
3. `plan_server_changes` crea una vista previa de las diferencias (Discord no cambia)
4. Una vez aprobado, `apply_changes` lo aplica

## Qué puedes gestionar {#scope}

- **Ajustes del servidor**: nombre, descripción, nivel de verificación, notificaciones, AFK, mensajes del sistema, Comunidad, canales de reglas y novedades, idioma, barra de mejoras, invitaciones en pausa
- **Roles**: nombre, color, mostrar por separado, mencionable, icono, permisos, orden
- **Categorías y canales**: texto, voz, anuncios, foro y escenario. Nombre, orden, tema, modo pausado, NSFW, ajustes de voz, etiquetas del foro y más
- **Permisos específicos**: roles, `@everyone` y miembros concretos, además de la sincronización con la categoría
- **Emojis, pegatinas, mesa de sonidos**, **widget**, **AutoMod**, **pantalla de bienvenida e incorporación**

Consulta el formato en [ServerSpec](/docs/server-spec).

## Lo que no se indica no se toca {#declarative}

Solo se gestiona lo que indicas. Los roles y canales omitidos quedan igual. Solo se elimina lo que aparece en `delete`.

## Servidores grandes {#large}

- Los servidores grandes devuelven primero un resumen y luego solo las categorías o secciones necesarias
- Los planes con más de 30 cambios se resumen; lee el plan completo por páginas con `get_operation`
- Los cambios se aplican uno a uno en segundo plano, así que los límites de frecuencia no agotan el tiempo de la IA

## Copiar canales {#copy}

`plan_channel_copy` duplica un canal con sus ajustes y permisos.

## Consultar permisos {#inspect}

`inspect_permissions` calcula los permisos efectivos: qué puede hacer un miembro en un canal, quién ve un canal y quién tiene un permiso. La página «Permisos» del panel compara roles entre sí o con miembros.

## No compatible {#unsupported}

- URL personalizadas (los bots no pueden cambiarlas con la API de Discord)
- Permisos de comandos de barra de otros bots
