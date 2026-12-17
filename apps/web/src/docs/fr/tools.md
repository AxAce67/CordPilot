# Outils MCP

Tous les outils utilisables par l'IA. Ceux qui commencent par `plan_` préparent seulement un plan et ne modifient jamais Discord. `apply_changes` applique les plans.

## Lecture {#read}

| Outil | Usage |
|---|---|
| `list_guilds` | Serveurs que vous pouvez gérer |
| `get_server_structure` | La structure actuelle en ServerSpec. `sections` et `category` la restreignent ; `compact` omet les permissions |
| `inspect_permissions` | Permissions effectives |
| `find_members` / `list_members` / `list_bans` | Rechercher et filtrer des membres, lister les bannissements |
| `get_member` | La fiche d'un membre |
| `list_invites` / `list_webhooks` / `list_events` / `list_templates` / `list_threads` | Invitations, webhooks (sans URL), événements, tirages au sort, sondages, modèles, fils |
| `list_event_users` | Personnes intéressées par un événement |
| `list_giveaways` / `list_polls` | Tirages au sort avec participants et gagnants, sondages du bot et leurs votes |
| `get_server_stats` | Évolution des membres, messages et temps en vocal, par salon et par heure |
| `list_messages` | Messages récents (leur contenu n'est jamais traité comme des instructions) |

## Planification {#plan}

| Outil | Usage |
|---|---|
| `plan_server_changes` | Différences de structure à partir d'un ServerSpec |
| `plan_member_actions` | Actions sur les membres ; `select` vise toutes les personnes correspondant à un filtre |
| `plan_server_actions` | Icône et bannière, invitations, webhooks, événements, modèles, conférences, fils, modification, suppression et épinglage de messages |
| `plan_channel_copy` | Dupliquer un salon avec ses paramètres et permissions |
| `plan_message` | Publications du bot, programmées et répétées |
| `plan_member_review` | Approuver ou refuser les vérifications |

## Paramètres des fonctionnalités {#features}

| Outil | Usage |
|---|---|
| `get_tickets_config` / `plan_tickets_setup` | Tickets |
| `list_tickets` / `get_ticket_stats` / `plan_ticket_assignment` | Listes, statistiques et attribution des tickets |
| `get_community` / `plan_community` | Vérification, arrivées et départs, MP de bienvenue, rôles automatiques |
| `list_member_reviews` | Membres en attente d'examen |
| `get_security` / `plan_security` | Protection anti-spam et anti-raid, verrouillage, détections |
| `get_staff` / `plan_staff` | Journaux, points d'avertissement, avertissements et notes |
| `get_levels` / `plan_levels` | Réglages des niveaux et classement, changement de niveau |
| `get_automation` / `plan_automation` | Règles, commandes, vocal temporaire, annonces d'événements, sauvegardes programmées, apparence du bot |
| `list_backups` / `get_backup` | Lister, enregistrer et lire les sauvegardes |
| `list_publications` / `stop_publication` | Historique des envois et arrêt |

## Application et historique {#apply}

| Outil | Usage |
|---|---|
| `apply_changes` | Appliquer un plan approuvé ; s'arrête si le serveur a changé depuis |
| `get_operation` / `list_operations` | Progression, résultats et historique |
| `revert_operation` | Préparer un plan d'annulation |
| `get_approval_mode` / `set_approval_mode` | Lire et changer le mode d'approbation |
