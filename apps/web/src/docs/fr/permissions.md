# Permissions et intents du bot

Réglages côté Discord nécessaires à CordPilot.

## Position du rôle {#role-position}

Discord ne permet à un bot de gérer que les rôles sous le sien et les membres qui les ont. Dans Paramètres du serveur → Rôles, placez le rôle de CordPilot au-dessus des rôles à gérer.

## Permissions du bot {#bot-permissions}

Le bot officiel est invité avec « Administrateur ». En plus, CordPilot vérifie **vos** permissions à chaque demande : l'IA ne peut jamais faire ce que vous ne pourriez pas faire.

En auto-hébergement avec des permissions réduites, accordez celles que vos fonctionnalités demandent :

| Fonctionnalité | Permissions |
|---|---|
| Structure | Gérer les rôles, Gérer les salons, Voir les salons |
| Membres | Gérer les rôles, Gérer les pseudos, Exclure temporairement, Expulser, Bannir |
| Messages | Envoyer des messages, Intégrer des liens, Gérer les messages |
| Tickets | Gérer les salons, Gérer les fils, Créer des fils privés |
| Webhooks et émojis | Gérer les webhooks, Gérer les expressions |
| Vocal | Rendre des membres muets, Déplacer des membres |
| Journaux | Voir les logs du serveur |

## Intents {#intents}

Activez-les dans Discord Developer Portal → Bot.

| Intent | Utilisé par |
|---|---|
| Server Members Intent | Listes de membres, rôles à l'arrivée, messages d'arrivée et de départ, règles d'arrivée et de rôle |
| Message Content Intent | Règles par mot-clé, lecture des messages d'autrui, contenu des messages dans les journaux |

Redémarrez le bot après les avoir activés.
