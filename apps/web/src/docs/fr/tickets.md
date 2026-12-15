# Tickets

Un support pour votre serveur. Quand un membre clique sur un bouton du panneau, CordPilot ouvre un salon ou un fil visible seulement par cette personne et votre équipe.

## Paramètres {#config}

| Paramètre | Signification |
|---|---|
| Types | « Assistance », « Signaler un bug », etc. Jusqu'à 5 en boutons, 25 en menu |
| Mode | Un salon privé (dans une catégorie) ou un fil privé (dans un salon parent) |
| Rôles de l'équipe | Rôles qui gèrent ce type. Au moins un |
| Formulaire | Jusqu'à 5 questions avant l'ouverture, courtes ou longues |
| Nom | Un numéro comme `ticket-0042`, ou le nom de la personne |
| Fermeture automatique | Fermeture après ce nombre d'heures d'inactivité (0 = désactivé) |
| Suppression | Suppression ce nombre d'heures après la fermeture |
| Transcription | Envoyée par MP à la personne à la fermeture, ou conservée dans un salon de journal |
| Évaluation | Demande par MP une note de 1 à 5 après la fermeture |

Les panneaux peuvent afficher une bannière, les tickets ouverts et le délai moyen de première réponse. L'IA utilise `get_tickets_config` / `plan_tickets_setup`.

## Commandes dans un ticket {#commands}

| Commande | Effet |
|---|---|
| `/ticket claim` / `unclaim` | Prendre en charge ou libérer le ticket |
| `/ticket close` | Fermer avec une raison |
| `/ticket closerequest` | Demander à la personne si c'est résolu |
| `/ticket reopen` | Rouvrir |
| `/ticket add` / `remove` | Ajouter ou retirer un membre |
| `/ticket rename` | Renommer |
| `/ticket transcript` | Obtenir la transcription |
| `/ticket delete` | Suppression |

## Listes et statistiques {#stats}

« Tickets » dans le tableau de bord, ou `list_tickets` / `get_ticket_stats`, montrent l'état, les personnes en charge, les délais de première réponse et les évaluations. `plan_ticket_assignment` vous attribue un ticket ou le libère.

> Les transcriptions sont envoyées dans des salons de journal Discord et par MP. Informez vos membres du traitement des archives de tickets.
