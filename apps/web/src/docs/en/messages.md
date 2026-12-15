# Messages and delivery

Send, schedule and repeat messages as the bot.

## Sending {#send}

Use Messages in the dashboard or `plan_message` from the AI.

- Text and embeds (title, description, color, image, fields)
- Link buttons
- Any channel or thread as the destination

**Mentions are silent by default.** Turn them on explicitly to notify `@everyone` or a role.

## Scheduling and repeats {#schedule}

- Schedule for a date and time. The dashboard uses your device's local time
- Daily and weekly repeats run every 24 or 168 hours
- `list_publications` shows history and upcoming runs; `stop_publication` stops future runs

If Discord has a temporary problem, a repeating delivery carries over to its next run.

> Self-hosted installs need the API (`pnpm api`) or the local MCP running to deliver scheduled posts.

## Revising a plan {#revise}

Open a plan from History in the dashboard to revise it. Each revision creates a new plan and leaves the original as is.

## Other actions {#other}

`plan_server_actions` also edits and deletes sent messages (in bulk when possible), pins, and creates, edits or deletes threads.

## Webhooks {#webhooks}

On the hosted bot, webhook URLs are sent to your DMs and never shown in the AI conversation. The local edition shows them in the conversation.
