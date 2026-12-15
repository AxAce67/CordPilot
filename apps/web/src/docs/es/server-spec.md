# ServerSpec

El JSON que describe la estructura de un servidor. `get_server_structure` lo devuelve y `plan_server_changes` lo recibe. Normalmente lo escribe la IA; esta página ayuda cuando algo falla o quieres un control preciso.

## Ejemplo {#example}

```json title="ServerSpec"
{
  "roles": [
    { "name": "Staff", "color": "#2f5bd3", "hoist": true, "permissions": ["ManageMessages", "ModerateMembers"] },
    { "name": "Member" }
  ],
  "categories": [
    {
      "name": "Support",
      "channels": [
        { "name": "help", "type": "text", "topic": "Ask here" },
        {
          "name": "staff-log",
          "type": "text",
          "overwrites": [
            { "target": "@everyone", "deny": ["ViewChannel"] },
            { "target": "Staff", "allow": ["ViewChannel"] }
          ]
        }
      ]
    }
  ]
}
```

## Claves {#keys}

| Clave | Significado |
|---|---|
| `guild` | Ajustes de todo el servidor |
| `roles` | Roles; el orden en que aparecen (de arriba abajo) es la jerarquía |
| `categories` | Categorías y sus `channels` |
| `channels` | Canales fuera de cualquier categoría |
| `emojis` / `stickers` / `soundboard` | Emojis, pegatinas, sonidos |
| `automod` | Reglas de AutoMod, identificadas por ID o nombre |
| `welcomeScreen` / `onboarding` | Pantalla de bienvenida e incorporación (solo servidores de comunidad, se sustituyen por completo) |
| `delete` | Nombres o ID de roles, canales, emojis, etc. que eliminar |

Los nombres de permisos son los de Discord, como `ViewChannel`, `SendMessages` y `ManageRoles`.

## Correspondencia {#matching}

- Con `id`, se usa el elemento con ese ID; un `name` distinto lo renombra
- Sin `id`, los roles se buscan por nombre y los canales por nombre, tipo y categoría
- Si hay varios candidatos, CordPilot lo rechaza en lugar de adivinar
- `get_server_structure` incluye los ID, así que los canales con el mismo nombre se distinguen

## Orden {#order}

**El orden de la lista es el orden en que se muestra.** Solo se reordenan entre sí los elementos indicados; los demás no se mueven.

## Permisos específicos {#overwrites}

- `overwrites` en un canal sustituye todos sus permisos de rol
- Los de miembros (`member:<user ID>`) solo cambian donde se indican; con allow y deny vacíos se quitan
- `syncPermissions: true` sincroniza con la categoría

## Eliminar {#delete}

Solo se elimina lo que aparece en `delete`. Omitir algo en el spec nunca lo elimina.

## Validación {#validation}

Esto falla en la fase de plan:

- Gestionar roles por encima del tuyo o del bot
- Conceder permisos que no tienes
- Actuar sobre miembros por encima de ti
- Ajustes que Discord rechazaría (requisitos de la pantalla de bienvenida, la incorporación, etc.)

## Imágenes y sonidos {#media}

Los iconos, emojis, pegatinas y sonidos se indican como URL y los descarga el servidor. Solo se permite https; se rechazan direcciones de red interna, archivos demasiado grandes y formatos incorrectos.
