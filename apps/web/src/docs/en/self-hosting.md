# Self-hosting

Run CordPilot with your own bot and database. You need Node.js 22 or later and Docker.

## Install {#install}

```sh
corepack enable
pnpm install
cp .env.example .env
docker compose up -d db
pnpm db:migrate
```

## Create the bot {#bot}

1. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications) and put the bot token in `DISCORD_TOKEN` in `.env`
2. In OAuth2 → URL Generator, choose `bot` and `applications.commands`, add the permissions you need and invite it
3. Move the bot's role above the roles it should manage
4. Enable the intents your features need ([Bot permissions and intents](/docs/permissions))

## Environment variables {#env}

| Variable | Meaning |
|---|---|
| `DISCORD_TOKEN` | Bot token |
| `DATABASE_URL` | PostgreSQL connection string |
| `PUBLIC_URL` | Public URL such as `https://example.com`; the same for the API and the bot |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | OAuth2 client ID and secret |
| `BETTER_AUTH_SECRET` | Secret for sign-in and MCP auth. Generate with `openssl rand -base64 32` and keep it |
| `APPROVER_USER_ID` | Your Discord user ID, for DM approvals in the local edition |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile keys for web verification |

## Local MCP (stdio) {#local-mcp}

The simplest setup for personal use. It runs with your bot token's permissions.

```sh title="Claude Code"
claude mcp add cordpilot -- node /path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs
```

```toml title="~/.codex/config.toml"
[mcp_servers.cordpilot]
command = "node"
args = ["/path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs"]
```

`.env` is loaded from the repository root. The local edition defaults to Full access.

## Remote MCP and dashboard {#remote}

Sign in with Discord, and let others use it too.

1. In the Developer Portal → OAuth2 → Redirects, add `{{origin}}/api/auth/callback/discord`
2. Set `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `BETTER_AUTH_SECRET` and `PUBLIC_URL`
3. Build the web app and start the API

```sh
pnpm web:build
pnpm api
```

4. Add `{{origin}}/mcp` to your AI client

## The bot process {#bot-process}

```sh
pnpm bot
```

DM approvals, tickets, verification, auto roles, join and leave messages, security, workflows and scheduled backups need the bot running.

## Going public {#production}

- Never log cookies, auth headers, OAuth query strings or webhook URLs
- Keep `BETTER_AUTH_SECRET` once generated. Changing it signs everyone out and disconnects every AI client
- Running a public instance makes you its operator. Publish your own terms and privacy policy
