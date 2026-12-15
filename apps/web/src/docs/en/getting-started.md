# Getting started

Add the hosted bot to your server and make your first request. It takes about five minutes.

## Requirements {#requirements}

- The Manage Server permission in the server you want to manage
- An AI client with remote MCP support (Claude Code, Codex, the Claude app and others)

## 1. Add the bot {#invite}

Use "Add to Discord" on the [home page](/) and pick your server.

Then open Server Settings → Roles and move **CordPilot's role above the roles it should manage**. Discord only lets bots manage roles below their own.

> ! Roles above the bot's role, and members who have them, cannot be managed through CordPilot.

## 2. Connect your AI client {#connect}

Add the MCP server URL to your client.

:::clients

The first time, a browser opens and asks you to sign in with Discord and allow the client. You can disconnect apps any time in [Account settings](/dashboard/account).

## 3. Ask something {#first-request}

Start with read-only requests to get a feel for it.

- "Which servers can you manage?"
- "Summarize this server's structure"
- "Who can see #general?"

Then ask for changes.

- "Create a welcome channel for new members"
- "Turn on spam protection. Delete floods and time out for 5 minutes"
- "Post a weekly reminder in #announcements every Monday at 10:00"

## 4. Approve {#approve}

The hosted bot starts in "Ask every time". When the AI wants to apply a change, CordPilot sends you a DM. Check it and press Approve and apply. Approvals expire after 10 minutes.

To receive DMs, allow direct messages from members of that server. If none arrive, see [Troubleshooting](/docs/troubleshooting#no-dm).

## Next {#next}

- [Approval modes](/docs/approval-modes): change how often you are asked
- [Dashboard](/docs/dashboard): configure everything without AI
- [MCP tools](/docs/tools): everything the AI can do
