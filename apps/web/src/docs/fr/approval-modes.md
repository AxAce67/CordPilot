# Modes d'approbation

Le niveau de vérification avant l'application des changements de l'IA. Ce réglage vaut **par utilisateur et par serveur** et ne concerne que les demandes des clients d'IA. Vos propres modifications dans le tableau de bord ne demandent jamais d'approbation.

## Les quatre modes {#modes}

| Mode | Consulter et planifier | Changements courants | Changements importants |
|---|---|---|---|
| **Lecture seule** | Oui | Non | Non |
| **Toujours demander** (recommandé) | Oui | Approbation par MP | Approbation par MP |
| **Automatique** | Oui | Appliqués | Approbation par MP |
| **Accès complet** | Oui | Appliqués | Appliqués |

Le bot officiel démarre sur « Toujours demander ». La version locale (avec votre token de bot) démarre sur « Accès complet ».

## Changements importants {#high-impact}

En mode « Automatique », ces changements difficiles à annuler ou de grande portée demandent toujours une approbation :

- Suppression de salons, rôles, émojis, messages, etc.
- Bannissements, expulsions, exclusions, purges, décisions de vérification, avertissements et notes
- Modification des permissions de rôles et de salons, attribution de rôles puissants
- Ordre des rôles, paramètres généraux du serveur, AutoMod et accueil des membres
- Annonces, verrouillage et salons pièges
- Paramètres de vérification, sécurité, journaux et automatisation
- Changement du mode d'approbation

## Changer de mode {#change}

- **Tableau de bord** : choisissez un serveur, puis Paramètres du serveur → Autorisations de l'IA
- **Depuis l'IA** : demandez « Mets mon mode d'approbation sur Toujours demander » (`set_approval_mode`)

Le rendre **plus strict** prend effet aussitôt. Le rendre **plus souple** demande toujours une approbation par MP : l'IA ne peut donc pas passer d'abord en Accès complet pour éviter les approbations.

## Approuver par MP {#dm}

- Le MP affiche les changements avec les boutons « Approuver et appliquer » et « Refuser »
- Seule la personne à l'origine de la demande peut les utiliser
- Ils expirent au bout de 10 minutes. Refaites la demande à l'IA pour obtenir un nouveau plan
- Les changements en attente figurent aussi dans « Approbations » du tableau de bord

> ! L'Accès complet applique bannissements et suppressions sans demander. Réservez-le aux clients de confiance et aux tâches que vous maîtrisez.
