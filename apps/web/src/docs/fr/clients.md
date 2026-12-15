# Connecter des clients d'IA

CordPilot prend en charge le MCP distant (Streamable HTTP) avec OAuth. Après l'ajout de l'URL, la première connexion ouvre un navigateur pour la connexion Discord et l'autorisation.

## URL du serveur {#url}

:::mcp-url

## Configuration par client {#clients}

:::clients

## Déroulement de la connexion {#auth}

1. Le client se connecte, voit qu'une connexion est requise et ouvre un navigateur
2. Connectez-vous avec Discord. CordPilot lit votre compte et la liste de vos serveurs
3. Vérifiez l'application à autoriser sur l'écran de consentement, puis autorisez-la
4. De retour dans le client, les outils sont prêts

> CordPilot ne fonctionne que sur les **serveurs où se trouve le bot et où vous avez « Gérer le serveur »**.

## Déconnecter {#revoke}

Utilisez « Applications d'IA connectées » dans les [paramètres du compte](/dashboard/account). L'accès cesse aussitôt. Réutiliser l'application demande une nouvelle autorisation.

## Exécution locale (stdio) {#stdio}

Avec votre propre token de bot, enregistrez le serveur MCP comme commande locale. Voir [Auto-hébergement](/docs/self-hosting#local-mcp).
