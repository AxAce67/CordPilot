# ServerSpec

Le JSON qui décrit la structure d'un serveur. `get_server_structure` le renvoie et `plan_server_changes` le reçoit. L'IA l'écrit en général pour vous ; cette page sert en cas de problème ou pour un contrôle précis.

## Exemple {#example}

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

## Clés {#keys}

| Clé | Signification |
|---|---|
| `guild` | Paramètres de tout le serveur |
| `roles` | Rôles ; l'ordre indiqué (du haut vers le bas) devient la hiérarchie |
| `categories` | Catégories et leurs `channels` |
| `channels` | Salons hors catégorie |
| `emojis` / `stickers` / `soundboard` | Émojis, autocollants, sons |
| `automod` | Règles AutoMod, associées par ID ou nom |
| `welcomeScreen` / `onboarding` | Écran de bienvenue et accueil (serveurs communautaires seulement, remplacement complet) |
| `delete` | Noms ou ID des rôles, salons, émojis, etc. à supprimer |

Les noms de permissions sont ceux de Discord, comme `ViewChannel`, `SendMessages` et `ManageRoles`.

## Correspondance {#matching}

- Avec `id`, l'élément portant cet ID est utilisé ; un `name` différent le renomme
- Sans `id`, les rôles sont associés par nom et les salons par nom, type et catégorie
- Si plusieurs candidats correspondent, CordPilot refuse au lieu de deviner
- `get_server_structure` inclut les ID : les salons de même nom restent distincts

## Ordre {#order}

**L'ordre indiqué devient l'ordre d'affichage.** Seuls les éléments indiqués sont réordonnés entre eux ; les autres restent en place.

## Permissions spécifiques {#overwrites}

- `overwrites` sur un salon remplace toutes ses permissions de rôle
- Celles des membres (`member:<user ID>`) ne changent que si elles sont indiquées ; allow et deny vides les retirent
- `syncPermissions: true` synchronise avec la catégorie

## Suppression {#delete}

Seuls les éléments nommés sous `delete` sont supprimés. Omettre un élément dans le spec ne le supprime jamais.

## Validation {#validation}

Ceci échoue à l'étape du plan :

- Gérer des rôles au-dessus du vôtre ou de celui du bot
- Accorder des permissions que vous n'avez pas
- Agir sur des membres au-dessus de vous
- Paramètres que Discord refuserait (conditions de l'écran de bienvenue, de l'accueil, etc.)

## Images et sons {#media}

Les icônes, émojis, autocollants et sons sont donnés par URL et récupérés par le serveur. Seul https est accepté ; les adresses internes, fichiers trop lourds et mauvais formats sont refusés.
