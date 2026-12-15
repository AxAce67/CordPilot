# Automatisation et paramètres du bot

Règles, commandes slash personnalisées, salons vocaux temporaires et apparence du bot. Utilisez « Automatisation et bot » dans le tableau de bord ou `get_automation` / `plan_automation` depuis l'IA.

## Règles {#workflows}

Un déclencheur et une action. 25 au maximum.

| Déclencheur | Actions |
|---|---|
| Un membre arrive (au choix, comptes récents seulement) | MP, publication, envoi à l'examen |
| Un rôle est attribué | MP, publication |
| Un message contient un mot-clé | Réponse, publication |
| Un ticket reste sans réponse un certain temps | Publication |
| Un jour et une heure chaque semaine (heure du Japon) | Publication |

- Les publications hebdomadaires partent si le bot détecte l'horaire dans les cinq minutes
- Les mots-clés nécessitent le Message Content Intent ; les arrivées et rôles, le Server Members Intent
- L'envoi à l'examen nécessite que la vérification soit activée

## Commandes personnalisées {#commands}

Jusqu'à 25 commandes slash comme `/rules` qui répondent avec un contenu fixe. Limitez-les à des rôles ou salons et ajoutez un délai d'attente.

## Salons vocaux temporaires {#voice}

Rejoindre un salon d'entrée crée un salon personnel, supprimé quand il se vide. Jusqu'à cinq entrées, chacune avec son nom de salon, sa limite et sa catégorie.

Le chat du salon affiche des boutons pour son propriétaire :

| Bouton | Effet |
|---|---|
| Nom et limite | Change le nom et la limite du salon |
| Verrouiller ou déverrouiller | Empêche `@everyone` de se connecter ; les invités et administrateurs peuvent toujours entrer |
| Masquer ou afficher | Masque le salon de la liste ou l'affiche à nouveau |
| Inviter | Laisse entrer quelqu'un dans un salon verrouillé ou masqué, s'il a accès à l'entrée |
| Retirer | Retire quelqu'un du salon ; cette personne ne peut plus y revenir |
| Transférer | Désigne un autre propriétaire |

Quand le propriétaire part, une personne encore présente prend le relais.

## Apparence du bot {#profile}

Changez le pseudo et l'avatar du bot sur ce serveur, la couleur des embeds, la langue et les réponses en cas de permission manquante ou d'attente. Les 8 langues proposées servent aux messages visibles par tous ; les réponses visibles par une seule personne suivent la langue de son Discord.
