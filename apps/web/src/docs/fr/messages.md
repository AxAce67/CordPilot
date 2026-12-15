# Messages et envois

Envoyez, programmez et répétez des messages avec le bot.

## Envoyer {#send}

Utilisez « Messages » dans le tableau de bord ou `plan_message` depuis l'IA.

- Texte et embeds (titre, description, couleur, image, champs)
- Boutons de lien
- N'importe quel salon ou fil comme destination

**Par défaut, les mentions ne notifient pas.** Activez-les explicitement pour prévenir `@everyone` ou un rôle.

## Programmation et répétition {#schedule}

- Programmez une date et une heure. Le tableau de bord utilise l'heure locale de votre appareil
- Les répétitions quotidiennes et hebdomadaires ont lieu toutes les 24 ou 168 heures
- `list_publications` montre l'historique et les prochains envois ; `stop_publication` arrête les suivants

En cas de problème temporaire chez Discord, un envoi répété est reporté à la prochaine occurrence.

> En auto-hébergement, l'API (`pnpm api`) ou le MCP local doit fonctionner pour envoyer les publications programmées.

## Reprendre un plan {#revise}

Ouvrez un plan depuis « Historique » pour le modifier. Chaque modification crée un nouveau plan et laisse l'original tel quel.

## Autres actions {#other}

`plan_server_actions` permet aussi de modifier et supprimer des messages envoyés (en lot si possible), d'épingler, et de créer, modifier ou supprimer des fils.

## Webhooks {#webhooks}

Avec le bot officiel, les URL de webhook sont envoyées dans vos MP et n'apparaissent jamais dans la conversation avec l'IA. La version locale les affiche dans la conversation.
