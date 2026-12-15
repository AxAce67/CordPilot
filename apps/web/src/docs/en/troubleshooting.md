# Troubleshooting

## A server is missing from the list {#no-guild}

- Check that the CordPilot bot is in that server
- Check that you have Manage Server there

## No DM arrives {#no-dm}

- In Discord's privacy settings, allow direct messages from members of that server
- Make sure you have not blocked the CordPilot bot
- When self-hosting, the bot (`pnpm bot`) must be running
- If the 10-minute approval expired, ask the AI again. Pending changes are also under Approvals in the dashboard

## "Permission denied" {#permission}

- Check that the role you want to change is not above CordPilot's role
- Check that your own role is above the role you want to change
- Check that you have the permission you are trying to grant

## "The server changed after the preview" {#stale}

Someone changed the server after the plan was made. Ask the AI again to draft a plan from the current state.

## Read only blocks applying {#readonly}

Your approval mode is Read only. Change it under Server settings in the dashboard, or apply from the dashboard yourself.

## The AI client cannot connect {#connect}

- Check that the URL is `{{mcp}}`
- Sign in again from the client (`/mcp` in Claude Code, `codex mcp login cordpilot` in Codex)
- Check that you have not disconnected it in [Account settings](/dashboard/account)

## Members or message contents are missing {#intents}

The Server Members Intent or Message Content Intent is needed. See [Bot permissions and intents](/docs/permissions#intents).

## Still stuck {#contact}

Report it on [GitHub Issues](https://github.com/AxAce67/CordPilot/issues). Including the server ID or operation ID helps. Never post tokens or webhook URLs.
