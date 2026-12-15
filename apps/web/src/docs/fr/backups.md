# Sauvegardes et restauration

Enregistrez rôles, catégories, salons et permissions, et restaurez seulement le nécessaire en cas de problème.

## Enregistrer {#save}

- **À la main** : « Sauvegardes » dans le tableau de bord, ou `list_backups` depuis l'IA
- **Programmé** : chaque jour ou chaque semaine (début le lundi, UTC), de 1 à 30 copies. Enregistré quand le bot fonctionne

Seule la structure est enregistrée. Les messages, membres et réglages des fonctionnalités de CordPilot ne sont pas inclus.

## Restaurer {#restore}

Lisez une sauvegarde avec `get_backup` et passez à `plan_server_changes` seulement les parties voulues. La restauration ajoute et met à jour ; rien d'existant n'est supprimé.

## Copier vers un autre serveur {#template}

Une sauvegarde peut servir de modèle pour un autre serveur. Les ID et permissions individuelles sont retirés.
