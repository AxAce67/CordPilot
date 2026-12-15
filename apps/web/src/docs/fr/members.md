# Membres

Cherchez des membres, gérez leurs rôles, agissez et conservez avertissements et notes.

## Trouver des membres {#find}

- `find_members` : par nom ou ID
- `list_members` : filtrer par rôle, sans rôle, date d'arrivée ou bots
- `get_member` : la fiche d'un membre (rôles, exclusion, points, avertissements et notes, détections, tickets, actions)

La liste des membres nécessite le Server Members Intent du bot.

## Actions {#actions}

`plan_member_actions` prépare :

- Ajout et retrait de rôles, pseudos
- Exclusions, expulsions, bannissements et débannissements
- Muet, déplacement et déconnexion en vocal
- Purge des membres inactifs

Avec `select`, toutes les personnes correspondant à un filtre sont incluses. Les cibles sont **fixées à la création du plan** et seules elles sont concernées. Le propriétaire, le bot et les personnes non gérables par la hiérarchie sont exclus automatiquement.

## Avertissements et notes {#warnings}

- Les **avertissements** portent des points et une expiration facultative, et peuvent être envoyés par MP
- Les **notes** sont réservées à l'équipe et jamais montrées au membre
- Quand les points actifs atteignent un seuil, CordPilot agit automatiquement (MP, exclusion ou examen). Réglez les seuils dans « Modération »
- Révoquer un avertissement ne lève pas les restrictions déjà appliquées

L'IA utilise `get_staff` / `plan_staff`.

## Examen des vérifications {#review}

Si la vérification utilise l'examen manuel, `list_member_reviews` liste les membres en attente et `plan_member_review` prépare les approbations ou refus. Ces décisions comptent comme des changements importants.
