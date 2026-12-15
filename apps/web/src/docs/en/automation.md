# Automation and bot settings

Workflows, custom slash commands, temporary voice channels and the bot's appearance. Use Automation & bot in the dashboard or `get_automation` / `plan_automation` from the AI.

## Workflows {#workflows}

A trigger plus an action. Up to 25.

| Trigger | Actions |
|---|---|
| A member joins (optionally only new accounts) | DM, post, send to review |
| A role is given | DM, post |
| A message contains a keyword | Reply, post |
| A ticket has no reply after some time | Post |
| A weekday and time each week (Japan time) | Post |

- Weekly posts go out when the bot sees the slot within five minutes
- Keywords need the Message Content Intent; joins and roles need the Server Members Intent
- Send to review requires verification to be on

## Custom commands {#commands}

Up to 25 slash commands such as `/rules` that reply with fixed content. Limit them to roles or channels and add a cooldown.

## Temporary voice channels {#voice}

Joining a lobby voice channel creates a personal room, removed when it empties. You can have up to five lobbies, each with its own room name, member limit and category.

The room's chat gets buttons for its owner:

| Button | What it does |
|---|---|
| Name & limit | Change the room's name and member limit |
| Toggle lock | Stop `@everyone` from connecting; invited members and admins can still join |
| Toggle visibility | Hide the room from the channel list, or show it again |
| Invite | Let someone into a locked or hidden room, as long as they may enter the lobby |
| Remove | Take someone out of the room; they cannot come back |
| Transfer | Make someone else the owner |

When the owner leaves, someone still in the room takes over.

## Bot appearance {#profile}

Change the bot's nickname and avatar in this server, the embed color, the language, and the replies shown when someone lacks permission or is on cooldown. There are 8 languages, used for messages everyone sees; replies only one person sees follow that person's Discord language.
