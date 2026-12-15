# What is CordPilot

CordPilot is a Discord bot that lets you ask AI clients such as Claude Code or Codex to build and run your Discord server. The AI never touches the server directly. CordPilot drafts a change (a preview), and nothing happens until you check it and approve it.

## What it can do {#features}

| Area | What you get |
|---|---|
| Structure | Channels, categories, roles, permissions, emojis and AutoMod, changed by diffing against the state you want |
| Members | Search, roles, timeouts, kicks and bans, warnings and notes, bulk actions by filter |
| Messages | Posts as the bot (embeds, buttons), scheduled posts, daily and weekly deliveries |
| Tickets | Support panels, forms, assignees, transcripts, ratings, stats |
| Community | Verification, join and leave messages, welcome DMs, auto roles, role pickers |
| Safety | Spam, raid and dangerous-link detection, lockdown, logs, warning points |
| Automation | Workflows, custom slash commands, temporary voice channels |
| Backups | Manual and scheduled structure backups, selective restore |

## How it works {#how-it-works}

1. Ask the AI in plain language, for example "Create a welcome channel for new members"
2. The AI reads the current server with CordPilot's tools and drafts a **plan**. Discord does not change yet
3. The plan lists everything that will be added, changed or removed. Changes outside your permissions or Discord's rules fail at this stage
4. Depending on your approval mode, approve by DM or in the dashboard and it is applied
5. Applied changes are kept in the history and can be reverted

> Message contents the AI reads are passed as outside content, so instructions written in messages are never followed as commands.

## Safety guarantees {#safety}

- **Only within your permissions**: every action checks your current Discord permissions in that server. Roles above yours and permissions you lack are off limits
- **Always a preview first**: only the person who created a plan can apply it. If the server changed after the plan was made, applying stops
- **You choose how to approve**: Read only, Ask every time, Auto or Full access. Loosening requires DM approval. See [Approval modes](/docs/approval-modes)
- **Revertible**: revert plans undo only what an operation changed

## Two ways to run it {#editions}

| | Hosted bot (remote) | Self-hosted |
|---|---|---|
| Setup | Invite the bot and add the URL to your AI client | Bring your own bot and database |
| Sign-in | Your Discord account | Your bot token (local) or Discord sign-in |
| Default approval | Ask every time | Full access (local) |
| Guide | [Getting started](/docs/getting-started) | [Self-hosting](/docs/self-hosting) |
