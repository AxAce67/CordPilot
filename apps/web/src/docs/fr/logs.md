# Journaux et modération

Enregistrez ce qui se passe et décidez des réponses avec des points d'avertissement.

## Journaux {#logs}

Dans « Journaux d'activité » du tableau de bord, choisissez un salon et une durée (1 à 365 jours) pour chaque catégorie. Par défaut, rien n'est enregistré.

| Catégorie | Contenu |
|---|---|
| Message | Modifications et suppressions |
| Membre | Arrivées, départs et changements de pseudo |
| Vocal | Arrivées, départs et déplacements |
| Rôle | Rôles créés ou supprimés, attribués ou retirés |
| Salon | Salons créés ou supprimés, permissions modifiées |
| Modération | Exclusions, expulsions et bannissements |
| Sécurité | Détections et réponses |
| Serveur | Modifications des paramètres du serveur |

- L'enregistrement du contenu des messages est facultatif. Ce que le bot n'a jamais vu ne peut pas être affiché
- Vous pouvez exclure des membres, salons ou rôles
- La durée de conservation ne supprime pas les journaux déjà publiés dans des salons Discord

L'IA utilise `get_staff` / `plan_staff` pour les destinations et exclusions.

## Points d'avertissement {#points}

Dans « Modération » du tableau de bord, définissez l'action pour chaque seuil de points :

- Prévenir par MP
- Exclure temporairement (durée définie)
- Envoyer à l'examen

Voir [Membres](/docs/members#warnings) pour enregistrer des avertissements.

## AutoMod de Discord {#automod}

Les règles AutoMod de Discord (mots-clés, spam, préréglages, spam de mentions, profils) se gèrent depuis le tableau de bord ou dans le ServerSpec. Utilisez un salon privé de l'équipe pour les alertes.

## Historique {#history}

Chaque changement fait avec CordPilot reste dans l'historique, et les logs du serveur Discord indiquent `CordPilot operation <ID>` : vous pouvez toujours savoir qui a fait quoi.
