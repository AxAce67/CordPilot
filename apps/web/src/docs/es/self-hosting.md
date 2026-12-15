# Autoalojamiento

Ejecuta CordPilot con tu propio bot y base de datos. Necesitas Node.js 22 o posterior y Docker.

## Instalación {#install}

```sh
corepack enable
pnpm install
cp .env.example .env
docker compose up -d db
pnpm db:migrate
```

## Crear el bot {#bot}

1. Crea una aplicación en el [Discord Developer Portal](https://discord.com/developers/applications) y pon el token del bot en `DISCORD_TOKEN` dentro de `.env`
2. En OAuth2 → URL Generator, elige `bot` y `applications.commands`, añade los permisos necesarios e invítalo
3. Sube el rol del bot por encima de los roles que debe gestionar
4. Activa los intents que necesiten tus funciones ([Permisos e intents del bot](/docs/permissions))

## Variables de entorno {#env}

| Variable | Significado |
|---|---|
| `DISCORD_TOKEN` | Token del bot |
| `DATABASE_URL` | Cadena de conexión de PostgreSQL |
| `PUBLIC_URL` | URL pública, como `https://example.com`; la misma para la API y el bot |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | ID y secreto de cliente OAuth2 |
| `BETTER_AUTH_SECRET` | Secreto para el inicio de sesión y la autenticación MCP. Genéralo con `openssl rand -base64 32` y consérvalo |
| `APPROVER_USER_ID` | Tu ID de usuario de Discord, para aprobar por MD en la versión local |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Claves de Cloudflare Turnstile para la verificación web |

## MCP local (stdio) {#local-mcp}

La opción más sencilla para uso personal. Funciona con los permisos del token de tu bot.

```sh title="Claude Code"
claude mcp add cordpilot -- node /path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs
```

```toml title="~/.codex/config.toml"
[mcp_servers.cordpilot]
command = "node"
args = ["/path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs"]
```

`.env` se lee desde la raíz del repositorio. La versión local usa «Acceso completo» por defecto.

## MCP remoto y panel {#remote}

Inicia sesión con Discord y permite que otros también lo usen.

1. En Developer Portal → OAuth2 → Redirects, añade `{{origin}}/api/auth/callback/discord`
2. Define `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `BETTER_AUTH_SECRET` y `PUBLIC_URL`
3. Compila la web e inicia la API

```sh
pnpm web:build
pnpm api
```

4. Añade `{{origin}}/mcp` a tu cliente de IA

## El proceso del bot {#bot-process}

```sh
pnpm bot
```

Las aprobaciones por MD, tickets, verificación, roles automáticos, mensajes de entrada y salida, seguridad, reglas y copias programadas necesitan el bot en marcha.

## Ponerlo en público {#production}

- No registres nunca cookies, cabeceras de autenticación, cadenas de consulta de OAuth ni URL de webhooks
- Conserva `BETTER_AUTH_SECRET` una vez generado. Cambiarlo cierra la sesión de todos y desconecta todos los clientes de IA
- Si tu instancia es pública, tú eres quien la gestiona. Publica tus propios términos y política de privacidad
