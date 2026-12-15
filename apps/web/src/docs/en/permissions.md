# Bot permissions and intents

Discord-side settings CordPilot needs.

## Role position {#role-position}

Discord only lets a bot manage roles below its own and members who have them. In Server Settings → Roles, place CordPilot's role above the roles you want to manage.

## Bot permissions {#bot-permissions}

The hosted bot is invited with Administrator. On top of that, CordPilot checks **your** permissions on every request, so the AI can never do something you could not.

When self-hosting with narrower permissions, grant what your features need:

| Feature | Permissions |
|---|---|
| Structure | Manage Roles, Manage Channels, View Channels |
| Members | Manage Roles, Manage Nicknames, Timeout Members, Kick, Ban |
| Messages | Send Messages, Embed Links, Manage Messages |
| Tickets | Manage Channels, Manage Threads, Create Private Threads |
| Webhooks and emojis | Manage Webhooks, Manage Expressions |
| Voice | Mute Members, Move Members |
| Logs | View Audit Log |

## Intents {#intents}

Enable them in the Discord Developer Portal → Bot.

| Intent | Used by |
|---|---|
| Server Members Intent | Member lists, roles on join, join and leave messages, join and role workflows |
| Message Content Intent | Keyword workflows, reading other people's messages, saving message contents in logs |

Restart the bot after enabling them.
