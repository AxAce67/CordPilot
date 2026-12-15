# Verification, welcome and auto roles

How new members are greeted. Use Verification, Welcome & leave and Auto roles in the dashboard, or `get_community` / `plan_community` from the AI.

## Verification {#verification}

New members accept your rules on a verification panel before they get access. Three methods:

| Method | What happens |
|---|---|
| Button | Pressing the button grants the verified role |
| Web check | A Cloudflare Turnstile check in the browser |
| Manual review | Staff approve or reject |

- **Deadline**: members who do not verify in time either expire or go to review
- **New accounts**: accounts younger than a threshold can be routed to the web check or review
- **Raids**: when [Security](/docs/security) detects a join raid, verification can tighten for a while

Keep the verified role separate from auto and self-assignable roles, and restrict what unverified members can see.

## Join and leave messages, welcome DMs {#welcome}

- Post an embed in a channel when members join or leave
- Send new members a welcome DM
- Set the title, text, color, image and a link button

## Auto roles {#roles}

- **On join**: give a role to everyone who joins
- **Role picker**: buttons or a select menu let members add and remove roles themselves (up to 25)

Roles with administrative permissions and ticket staff roles cannot be auto roles.

Roles on join and join and leave messages need the bot's Server Members Intent.
