# Dépannage

## Un serveur manque dans la liste {#no-guild}

- Vérifiez que le bot CordPilot est sur ce serveur
- Vérifiez que vous y avez « Gérer le serveur »

## Aucun MP n'arrive {#no-dm}

- Dans les paramètres de confidentialité de Discord, autorisez les messages privés des membres de ce serveur
- Vérifiez que vous n'avez pas bloqué le bot CordPilot
- En auto-hébergement, le bot (`pnpm bot`) doit fonctionner
- Si l'approbation de 10 minutes a expiré, refaites la demande à l'IA. Les changements en attente figurent aussi dans « Approbations »

## « Permission refusée » {#permission}

- Vérifiez que le rôle à modifier n'est pas au-dessus de celui de CordPilot
- Vérifiez que votre rôle est au-dessus de celui à modifier
- Vérifiez que vous avez la permission que vous voulez accorder

## « Le serveur a changé depuis l'aperçu » {#stale}

Quelqu'un a modifié le serveur après la création du plan. Redemandez à l'IA un plan à partir de l'état actuel.

## La lecture seule empêche l'application {#readonly}

Votre mode d'approbation est « Lecture seule ». Changez-le dans « Paramètres du serveur » ou appliquez vous-même depuis le tableau de bord.

## Le client d'IA ne se connecte pas {#connect}

- Vérifiez que l'URL est `{{mcp}}`
- Reconnectez-vous depuis le client (`/mcp` dans Claude Code, `codex mcp login cordpilot` dans Codex)
- Vérifiez que vous ne l'avez pas déconnecté dans les [paramètres du compte](/dashboard/account)

## Des membres ou contenus de messages manquent {#intents}

Le Server Members Intent ou le Message Content Intent est nécessaire. Voir [Permissions et intents du bot](/docs/permissions#intents).

## Toujours bloqué {#contact}

Signalez-le sur [GitHub Issues](https://github.com/AxAce67/CordPilot/issues). L'ID du serveur ou de l'opération est utile. Ne publiez jamais de tokens ni d'URL de webhook.
