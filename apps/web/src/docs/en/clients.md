# Connecting AI clients

CordPilot supports remote MCP (Streamable HTTP) with OAuth. After you add the URL, the first connection opens a browser for Discord sign-in and consent.

## Server URL {#url}

:::mcp-url

## Per-client setup {#clients}

:::clients

## How sign-in works {#auth}

1. The client connects, sees that sign-in is required and opens a browser
2. Sign in with Discord. CordPilot reads your account and the servers you are in
3. Review which app you are allowing on the consent screen and allow it
4. Back in the client, the tools are ready

> CordPilot only works with **servers the bot is in and where you have Manage Server**.

## Disconnecting {#revoke}

Use Connected AI apps in [Account settings](/dashboard/account). Access stops immediately. Using the app again requires a new consent.

## Running locally (stdio) {#stdio}

With your own bot token, register the MCP server as a local command. See [Self-hosting](/docs/self-hosting#local-mcp).
