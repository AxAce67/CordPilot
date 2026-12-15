# Backups and restore

Save roles, categories, channels and permissions, and restore just what you need when something breaks.

## Saving {#save}

- **Manually**: Backups in the dashboard, or `list_backups` from the AI
- **On a schedule**: daily or weekly (weeks start Monday, UTC), keeping 1–30 copies. Saved while the bot is running

Only the structure is saved. Messages, members and CordPilot feature settings are not included.

## Restoring {#restore}

Read a backup with `get_backup` and pass only the parts you want back to `plan_server_changes`. Restores add and update; nothing that exists now is removed.

## Copying to another server {#template}

A backup can be used as a template for another server. IDs and member overwrites are dropped.
