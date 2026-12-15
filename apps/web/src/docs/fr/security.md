# Sécurité

Détectez le spam et les raids et réagissez automatiquement. Utilisez « Sécurité » dans le tableau de bord ou `get_security` / `plan_security` depuis l'IA.

## Détections {#rules}

| Règle | Détecte | Réponses |
|---|---|---|
| Salon piège | Messages dans un salon dédié où il ne faut pas publier | Surveiller, supprimer, exclure, expulser, bannir |
| Spam | Rafales ou messages identiques répétés | Surveiller, supprimer, exclure |
| Mentions | Beaucoup de mentions dans un message | Surveiller, supprimer, exclure |
| Invitations | Liens d'invitation Discord | Surveiller, supprimer, exclure |
| Liens dangereux | Liens vers les domaines de votre liste de blocage | Surveiller, supprimer, exclure |
| Raids | Beaucoup d'arrivées en peu de temps | Surveiller, exclure |
| Comptes récents | Arrivées de comptes très récents | Surveiller, exclure |
| Bots | Un bot est ajouté | Surveiller, expulser |
| Changements en masse | Une personne fait beaucoup de changements (suppressions, etc.) très vite | Surveiller |

Chaque règle a des seuils réglables (messages par secondes, ancienneté du compte en heures, etc.).

## Commencer par surveiller {#monitor}

Réglez d'abord les règles sur « Surveiller » et examinez les détections avant d'automatiser. Une réponse automatique s'exécute à chaque détection, sans approbation.

## Alertes et exclusions {#alerts}

- Envoyer les détections dans un salon privé de l'équipe
- Exclure des rôles, membres ou salons
- Choisir d'envoyer ou non un MP aux personnes concernées et de supprimer ou non les messages signalés

## Verrouillage {#lockdown}

Pendant un raid, empêchez `@everyone` de publier dans les salons choisis. Les administrateurs et membres explicitement autorisés peuvent toujours écrire. Déverrouillez depuis le même écran pour rétablir les permissions.
