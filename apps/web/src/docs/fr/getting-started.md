# Premiers pas

Ajoutez le bot officiel à votre serveur et faites votre première demande. Comptez environ cinq minutes.

## Prérequis {#requirements}

- La permission « Gérer le serveur » sur le serveur à gérer
- Un client d'IA compatible avec le MCP distant (Claude Code, Codex, l'application Claude, etc.)

## 1. Ajouter le bot {#invite}

Cliquez sur « Ajouter à Discord » sur la [page d'accueil](/) et choisissez votre serveur.

Ouvrez ensuite Paramètres du serveur → Rôles et placez **le rôle de CordPilot au-dessus des rôles à gérer**. Discord ne permet aux bots de gérer que les rôles situés sous le leur.

> ! Les rôles au-dessus de celui du bot, et les membres qui les ont, ne peuvent pas être gérés par CordPilot.

## 2. Connecter votre client d'IA {#connect}

Ajoutez l'URL du serveur MCP à votre client.

:::clients

La première fois, un navigateur s'ouvre pour vous connecter avec Discord et autoriser le client. Vous pouvez déconnecter des applications à tout moment dans les [paramètres du compte](/dashboard/account).

## 3. Faire une demande {#first-request}

Commencez par des demandes en lecture seule pour vous familiariser.

- « Quels serveurs peux-tu gérer ? »
- « Résume la structure de ce serveur »
- « Qui peut voir #general ? »

Puis demandez des changements.

- « Crée un salon d'accueil pour les nouveaux membres »
- « Active l'anti-spam. Supprime le flood et exclus 5 minutes »
- « Publie un rappel dans #announcements chaque lundi à 10 h »

## 4. Approuver {#approve}

Le bot officiel démarre sur « Toujours demander ». Quand l'IA veut appliquer un changement, CordPilot vous envoie un MP. Vérifiez-le et cliquez sur « Approuver et appliquer ». Les approbations expirent après 10 minutes.

Pour recevoir les MP, autorisez les messages privés des membres de ce serveur. Si rien n'arrive, voir [Dépannage](/docs/troubleshooting#no-dm).

## Et ensuite {#next}

- [Modes d'approbation](/docs/approval-modes) : choisir quand on vous demande
- [Tableau de bord](/docs/dashboard) : tout régler sans IA
- [Outils MCP](/docs/tools) : tout ce que l'IA peut faire
