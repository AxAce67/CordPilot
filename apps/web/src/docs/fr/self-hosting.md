# Auto-hébergement

Faites fonctionner CordPilot avec votre propre bot et votre base de données. Il faut Node.js 22 ou plus récent et Docker.

## Installation {#install}

```sh
corepack enable
pnpm install
cp .env.example .env
docker compose up -d db
pnpm db:migrate
```

## Créer le bot {#bot}

1. Créez une application dans le [Discord Developer Portal](https://discord.com/developers/applications) et mettez le token du bot dans `DISCORD_TOKEN` du fichier `.env`
2. Dans OAuth2 → URL Generator, choisissez `bot` et `applications.commands`, ajoutez les permissions nécessaires et invitez-le
3. Placez le rôle du bot au-dessus des rôles à gérer
4. Activez les intents nécessaires à vos fonctionnalités ([Permissions et intents du bot](/docs/permissions))

## Variables d'environnement {#env}

| Variable | Signification |
|---|---|
| `DISCORD_TOKEN` | Token du bot |
| `DATABASE_URL` | Chaîne de connexion PostgreSQL |
| `PUBLIC_URL` | URL publique, comme `https://example.com` ; la même pour l'API et le bot |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | ID et secret client OAuth2 |
| `BETTER_AUTH_SECRET` | Secret pour la connexion et l'authentification MCP. Générez-le avec `openssl rand -base64 32` et conservez-le |
| `APPROVER_USER_ID` | Votre ID utilisateur Discord, pour les approbations par MP en version locale |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Clés Cloudflare Turnstile pour la vérification web |

## MCP local (stdio) {#local-mcp}

La solution la plus simple pour un usage personnel. Elle fonctionne avec les permissions de votre token de bot.

```sh title="Claude Code"
claude mcp add cordpilot -- node /path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs
```

```toml title="~/.codex/config.toml"
[mcp_servers.cordpilot]
command = "node"
args = ["/path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs"]
```

`.env` est lu à la racine du dépôt. La version locale est par défaut en « Accès complet ».

## MCP distant et tableau de bord {#remote}

Connectez-vous avec Discord et laissez d'autres personnes l'utiliser.

1. Dans Developer Portal → OAuth2 → Redirects, ajoutez `{{origin}}/api/auth/callback/discord`
2. Renseignez `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `BETTER_AUTH_SECRET` et `PUBLIC_URL`
3. Construisez l'application web et démarrez l'API

```sh
pnpm web:build
pnpm api
```

4. Ajoutez `{{origin}}/mcp` à votre client d'IA

## Le processus du bot {#bot-process}

```sh
pnpm bot
```

Les approbations par MP, tickets, la vérification, les rôles automatiques, messages d'arrivée et de départ, la sécurité, les règles et sauvegardes programmées nécessitent que le bot fonctionne.

## Mise en ligne publique {#production}

- N'écrivez jamais dans les journaux les cookies, en-têtes d'authentification, paramètres OAuth ni URL de webhook
- Conservez `BETTER_AUTH_SECRET` une fois généré. Le changer déconnecte tout le monde et tous les clients d'IA
- Une instance publique fait de vous son exploitant. Publiez vos propres conditions et politique de confidentialité
