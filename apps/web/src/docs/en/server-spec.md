# ServerSpec

The JSON that describes a server's structure. `get_server_structure` returns it and `plan_server_changes` takes it. The AI usually writes it for you; this page helps when something goes wrong or you want precise control.

## Example {#example}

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

## Keys {#keys}

| Key | Meaning |
|---|---|
| `guild` | Server-wide settings |
| `roles` | Roles; listed order (top first) becomes the hierarchy |
| `categories` | Categories and their `channels` |
| `channels` | Channels outside any category |
| `emojis` / `stickers` / `soundboard` | Emojis, stickers, sounds |
| `automod` | AutoMod rules, matched by ID or name |
| `welcomeScreen` / `onboarding` | Welcome screen and onboarding (Community servers only, full replacement) |
| `delete` | Names or IDs of roles, channels, emojis and so on to delete |

Permission names are Discord's, such as `ViewChannel`, `SendMessages` and `ManageRoles`.

## Matching {#matching}

- With `id`, the item with that ID is matched; a different `name` renames it
- Without `id`, roles match by name and channels by name, type and category
- If several candidates match, CordPilot refuses instead of guessing
- `get_server_structure` includes IDs, so channels with the same name stay distinct

## Order {#order}

**Listed order becomes display order.** Only listed items are reordered among themselves; unlisted items keep their place.

## Overwrites {#overwrites}

- `overwrites` on a channel replaces all of its role overwrites
- Member overwrites (`member:<user ID>`) change only where listed; empty allow and deny removes one
- `syncPermissions: true` syncs with the category

## Deleting {#delete}

Only items named under `delete` are deleted. Leaving something out of the spec never deletes it.

## Validation {#validation}

These fail at the plan stage:

- Managing roles above yours or the bot's
- Granting permissions you do not have
- Acting on members above you
- Settings Discord would reject (welcome screen and onboarding requirements and so on)

## Images and sounds {#media}

Icons, emojis, stickers and sounds are given as URLs and fetched by the server. Only https is allowed; internal network addresses, oversized files and wrong formats are refused.
