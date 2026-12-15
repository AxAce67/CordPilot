# Qu'est-ce que CordPilot

CordPilot est un bot Discord qui vous permet de demander à des clients d'IA comme Claude Code ou Codex de créer et gérer votre serveur. L'IA n'agit jamais directement sur le serveur. CordPilot prépare un changement (un aperçu), et rien ne se passe avant votre vérification et votre approbation.

## Ce qu'il peut faire {#features}

| Domaine | Contenu |
|---|---|
| Structure | Salons, catégories, rôles, permissions, émojis et AutoMod, modifiés par différence avec l'état voulu |
| Membres | Recherche, rôles, exclusions, expulsions et bannissements, avertissements et notes, actions groupées par filtre |
| Messages | Publications du bot (embeds, boutons), programmées, quotidiennes et hebdomadaires |
| Tickets | Panneaux d'accueil, formulaires, prise en charge, transcriptions, évaluations, statistiques |
| Communauté | Vérification, messages d'arrivée et de départ, MP de bienvenue, rôles automatiques, panneaux de rôles |
| Protection | Détection du spam, des raids et liens dangereux, verrouillage, journaux, points d'avertissement |
| Automatisation | Règles, commandes slash personnalisées, salons vocaux temporaires |
| Sauvegardes | Sauvegardes manuelles et programmées de la structure, restauration sélective |

## Fonctionnement {#how-it-works}

1. Demandez à l'IA avec vos mots, par exemple « Crée un salon d'accueil pour les nouveaux membres »
2. L'IA lit le serveur actuel avec les outils de CordPilot et prépare un **plan**. Discord ne change pas encore
3. Le plan liste tout ce qui sera ajouté, modifié ou supprimé. Les changements hors de vos permissions ou des règles de Discord échouent à cette étape
4. Selon votre mode d'approbation, approuvez par MP ou dans le tableau de bord, et il s'applique
5. Les changements appliqués restent dans l'historique et peuvent être annulés

> Le contenu des messages lus par l'IA est transmis comme contenu externe : les instructions qui y figurent ne sont jamais suivies comme des ordres.

## Garanties de sécurité {#safety}

- **Uniquement dans vos permissions** : chaque action vérifie vos permissions Discord actuelles sur ce serveur. Les rôles au-dessus du vôtre et les permissions que vous n'avez pas sont hors d'atteinte
- **Toujours un aperçu d'abord** : seule la personne qui a créé un plan peut l'appliquer. Si le serveur a changé depuis, l'application s'arrête
- **Vous choisissez comment approuver** : Lecture seule, Toujours demander, Automatique ou Accès complet. Assouplir demande une approbation par MP. Voir [Modes d'approbation](/docs/approval-modes)
- **Réversible** : les plans d'annulation défont seulement ce qu'une opération a modifié

## Deux façons de l'utiliser {#editions}

| | Bot officiel (distant) | Auto-hébergé |
|---|---|---|
| Mise en place | Inviter le bot et ajouter l'URL à votre client d'IA | Fournir votre bot et votre base de données |
| Connexion | Votre compte Discord | Votre token de bot (local) ou connexion Discord |
| Approbation par défaut | Toujours demander | Accès complet (local) |
| Guide | [Premiers pas](/docs/getting-started) | [Auto-hébergement](/docs/self-hosting) |
