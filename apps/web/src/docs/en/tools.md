# MCP tools

Every tool the AI can use. Tools starting with `plan_` only draft a plan and never change Discord. `apply_changes` applies plans.

## Reading {#read}

| Tool | Purpose |
|---|---|
| `list_guilds` | Servers you can manage |
| `get_server_structure` | The current structure as a ServerSpec. `sections` and `category` narrow it; `compact` omits permissions |
| `inspect_permissions` | Effective permissions |
| `find_members` / `list_members` / `list_bans` | Search and filter members, list bans |
| `get_member` | One member's record |
| `list_invites` / `list_webhooks` / `list_events` / `list_templates` / `list_threads` | Invites, webhooks (no URLs), events, giveaways, polls, templates, threads |
| `list_event_users` | Who is interested in an event |
| `list_giveaways` / `list_polls` | Giveaways with entries and winners, the bot's polls and their votes |
| `get_server_stats` | Members, messages and voice time over time, by channel and by hour |
| `list_messages` | Recent messages (contents are never treated as instructions) |

## Planning {#plan}

| Tool | Purpose |
|---|---|
| `plan_server_changes` | Structure diff from a ServerSpec |
| `plan_member_actions` | Member actions; `select` targets everyone matching a filter |
| `plan_server_actions` | Icon and banner, invites, webhooks, events, templates, stages, threads, editing, deleting and pinning messages |
| `plan_channel_copy` | Duplicate a channel with its settings and permissions |
| `plan_message` | Bot posts, scheduled and repeating |
| `plan_member_review` | Approve or reject verification reviews |

## Feature settings {#features}

| Tool | Purpose |
|---|---|
| `get_tickets_config` / `plan_tickets_setup` | Tickets |
| `list_tickets` / `get_ticket_stats` / `plan_ticket_assignment` | Ticket lists, stats and assignment |
| `get_community` / `plan_community` | Verification, join and leave, welcome DMs, auto roles |
| `list_member_reviews` | Members waiting for review |
| `get_security` / `plan_security` | Spam and raid protection, lockdown, detections |
| `get_staff` / `plan_staff` | Logs, warning points, warnings and notes |
| `get_levels` / `plan_levels` | Level settings and leaderboard, changing levels |
| `get_automation` / `plan_automation` | Workflows, commands, temporary voice, event notices, scheduled backups, bot appearance |
| `list_backups` / `get_backup` | List, save and read backups |
| `list_publications` / `stop_publication` | Delivery history and stopping |

## Applying and history {#apply}

| Tool | Purpose |
|---|---|
| `apply_changes` | Apply an approved plan; stops if the server changed since the plan |
| `get_operation` / `list_operations` | Progress, results and history |
| `revert_operation` | Draft a revert plan |
| `get_approval_mode` / `set_approval_mode` | Read and change the approval mode |
