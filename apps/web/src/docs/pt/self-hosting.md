# Hospedagem própria

Rode o CordPilot com seu próprio bot e banco de dados. É preciso Node.js 22 ou mais recente e Docker.

## Instalação {#install}

```sh
corepack enable
pnpm install
cp .env.example .env
docker compose up -d db
pnpm db:migrate
```

## Criar o bot {#bot}

1. Crie um aplicativo no [Discord Developer Portal](https://discord.com/developers/applications) e coloque o token do bot em `DISCORD_TOKEN` no `.env`
2. Em OAuth2 → URL Generator, escolha `bot` e `applications.commands`, adicione as permissões necessárias e convide-o
3. Mova o cargo do bot para cima dos cargos que ele deve gerenciar
4. Ative os intents que seus recursos precisam ([Permissões e intents do bot](/docs/permissions))

## Variáveis de ambiente {#env}

| Variável | Significado |
|---|---|
| `DISCORD_TOKEN` | Token do bot |
| `DATABASE_URL` | String de conexão do PostgreSQL |
| `PUBLIC_URL` | URL pública, como `https://example.com`; a mesma para a API e o bot |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | ID e segredo do cliente OAuth2 |
| `BETTER_AUTH_SECRET` | Segredo para login e autenticação MCP. Gere com `openssl rand -base64 32` e guarde |
| `APPROVER_USER_ID` | Seu ID de usuário do Discord, para aprovações por DM na versão local |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Chaves do Cloudflare Turnstile para a verificação pela web |

## MCP local (stdio) {#local-mcp}

A forma mais simples para uso pessoal. Roda com as permissões do seu token de bot.

```sh title="Claude Code"
claude mcp add cordpilot -- node /path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs
```

```toml title="~/.codex/config.toml"
[mcp_servers.cordpilot]
command = "node"
args = ["/path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs"]
```

O `.env` é lido da raiz do repositório. A versão local usa “Acesso total” por padrão.

## MCP remoto e painel {#remote}

Entre com o Discord e deixe outras pessoas usarem também.

1. Em Developer Portal → OAuth2 → Redirects, adicione `{{origin}}/api/auth/callback/discord`
2. Defina `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `BETTER_AUTH_SECRET` e `PUBLIC_URL`
3. Gere o app web e inicie a API

```sh
pnpm web:build
pnpm api
```

4. Adicione `{{origin}}/mcp` ao seu cliente de IA

## O processo do bot {#bot-process}

```sh
pnpm bot
```

Aprovações por DM, tickets, verificação, cargos automáticos, mensagens de entrada e saída, segurança, regras e backups agendados precisam do bot rodando.

## Tornar público {#production}

- Nunca grave em logs cookies, cabeçalhos de autenticação, parâmetros do OAuth ou URLs de webhook
- Mantenha `BETTER_AUTH_SECRET` depois de gerado. Mudá-lo encerra todas as sessões e desconecta todos os clientes de IA
- Manter uma instância pública faz de você o operador. Publique seus próprios termos e política de privacidade
