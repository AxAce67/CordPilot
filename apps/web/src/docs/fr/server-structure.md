# Structure du serveur

Décrivez salons, catégories, rôles et permissions comme **l'état voulu (un ServerSpec)**, et CordPilot ne change que la différence.

## Déroulement {#flow}

1. L'IA lit la structure actuelle avec `get_server_structure`
2. Elle écrit un spec pour les parties à modifier
3. `plan_server_changes` crée un aperçu des différences (Discord ne change pas)
4. Une fois approuvé, `apply_changes` l'applique

## Ce que vous pouvez gérer {#scope}

- **Paramètres du serveur** : nom, description, niveau de vérification, notifications par défaut, AFK, messages système, Communauté, salons des règles et des mises à jour, langue, barre de boosts, invitations suspendues
- **Rôles** : nom, couleur, affichage séparé, mentionnable, icône, permissions, ordre
- **Catégories et salons** : textuel, vocal, annonces, forum et conférence. Nom, ordre, sujet, mode lent, NSFW, réglages vocaux, tags de forum, etc.
- **Permissions spécifiques** : rôles, `@everyone` et membres individuels, ainsi que la synchronisation avec la catégorie
- **Émojis, autocollants, soundboard**, **widget**, **AutoMod**, **écran de bienvenue et accueil des membres**

Voir [ServerSpec](/docs/server-spec) pour le format.

## Ce qui n'est pas indiqué ne change pas {#declarative}

Seul ce que vous indiquez est géré. Les rôles et salons omis restent tels quels. Seuls les éléments nommés sous `delete` sont supprimés.

## Grands serveurs {#large}

- Les grands serveurs renvoient d'abord une vue d'ensemble, puis seulement les catégories ou sections utiles
- Les plans de plus de 30 changements sont résumés ; lisez le plan complet page par page avec `get_operation`
- Les changements s'appliquent un par un en arrière-plan : les limites de débit ne font pas expirer l'IA

## Copier des salons {#copy}

`plan_channel_copy` duplique un salon avec ses paramètres et permissions.

## Examiner les permissions {#inspect}

`inspect_permissions` calcule les permissions effectives : ce qu'un membre peut faire dans un salon, qui voit un salon, qui a une permission. La page « Permissions » du tableau de bord compare les rôles entre eux ou avec des membres.

## Non pris en charge {#unsupported}

- URL personnalisées (les bots ne peuvent pas les changer via l'API Discord)
- Permissions des commandes slash d'autres bots
