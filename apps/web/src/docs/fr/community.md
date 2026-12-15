# Vérification, accueil et rôles automatiques

L'accueil des nouveaux membres. Utilisez « Vérification », « Accueil et départ » et « Rôles automatiques » dans le tableau de bord, ou `get_community` / `plan_community` depuis l'IA.

## Vérification {#verification}

Les nouveaux membres acceptent vos règles sur un panneau de vérification avant d'avoir accès. Trois méthodes :

| Méthode | Déroulement |
|---|---|
| Bouton | Appuyer sur le bouton attribue le rôle vérifié |
| Vérification web | Un contrôle Cloudflare Turnstile dans le navigateur |
| Examen manuel | L'équipe approuve ou refuse |

- **Délai** : sans vérification à temps, la demande expire ou passe à l'examen
- **Comptes récents** : les comptes plus jeunes qu'un seuil peuvent passer par la vérification web ou l'examen
- **Raids** : quand la [Sécurité](/docs/security) détecte des arrivées en masse, la vérification peut être renforcée un moment

Gardez le rôle vérifié distinct des rôles automatiques et en libre-service, et limitez ce que voient les membres non vérifiés.

## Messages d'arrivée et de départ, MP de bienvenue {#welcome}

- Publier un embed dans un salon à l'arrivée ou au départ d'un membre
- Envoyer un MP de bienvenue aux nouveaux membres
- Définir le titre, le texte, la couleur, l'image et un bouton de lien

## Rôles automatiques {#roles}

- **À l'arrivée** : attribue un rôle à chaque arrivant
- **Panneau de rôles** : boutons ou menu pour que les membres ajoutent et retirent leurs rôles (25 au maximum)

Les rôles avec des permissions d'administration et ceux de l'équipe de tickets ne peuvent pas être automatiques.

Les rôles à l'arrivée et les messages d'arrivée et de départ nécessitent le Server Members Intent du bot.
