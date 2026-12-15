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

Joining the lobby voice channel creates a personal voice channel in the same category, removed when it empties. Set the name and member limit. The owner can lock the room (blocks `@everyone` from connecting; explicitly allowed members and admins can still join).

## Bot appearance {#profile}

Change the bot's nickname and avatar in this server, the embed color, the language, and the replies shown when someone lacks permission or is on cooldown.
