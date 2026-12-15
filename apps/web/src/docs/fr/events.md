# Événements

Créez des événements Discord et laissez le bot les annoncer et envoyer des rappels. Utilisez « Événements » dans le tableau de bord ou `list_events` / `plan_server_actions` depuis l'IA.

## Créer des événements {#create}

- Dans un salon vocal, une conférence ou ailleurs (une URL ou un lieu). Les événements ailleurs nécessitent aussi une heure de fin
- Répétition quotidienne, hebdomadaire, toutes les deux semaines ou mensuelle. Mensuel signifie le même jour de la même semaine, comme le deuxième vendredi
- Démarrez-les, terminez-les ou supprimez-les
- Voir qui a cliqué sur « Intéressé » (`list_event_users` depuis l'IA)

## Annonces et rappels {#notices}

Le bot publie dans le salon choisi à la création d'un événement et avant son début (jusqu'à trois rappels, par exemple un jour, une heure ou 10 minutes avant). Il peut mentionner un rôle. Depuis l'IA, réglez `events` dans `plan_automation`.

- Les événements dans des salons invisibles pour `@everyone` sont ignorés
- Les annonces très en retard parce que le bot était hors ligne ne sont pas envoyées
