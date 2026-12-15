# 自行架設

使用自己的機器人和資料庫執行 CordPilot。需要 Node.js 22 或更高版本以及 Docker。

## 安裝 {#install}

```sh
corepack enable
pnpm install
cp .env.example .env
docker compose up -d db
pnpm db:migrate
```

## 建立機器人 {#bot}

1. 在 [Discord Developer Portal](https://discord.com/developers/applications) 建立應用程式，並將機器人權杖填入 `.env` 的 `DISCORD_TOKEN`
2. 在 OAuth2 → URL Generator 中選擇 `bot` 和 `applications.commands`，新增所需權限並邀請
3. 將機器人的身分組移到要管理的身分組之上
4. 開啟所用功能需要的 Intent（[機器人權限和 Intent](/docs/permissions)）

## 環境變數 {#env}

| 變數 | 含義 |
|---|---|
| `DISCORD_TOKEN` | 機器人權杖 |
| `DATABASE_URL` | PostgreSQL 連線字串 |
| `PUBLIC_URL` | 公開 URL，例如 `https://example.com`；API 和機器人使用相同的值 |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | OAuth2 的用戶端 ID 和密鑰 |
| `BETTER_AUTH_SECRET` | 用於登入和 MCP 驗證的密鑰。用 `openssl rand -base64 32` 產生並妥善保管 |
| `APPROVER_USER_ID` | 你的 Discord 使用者 ID，用於本機版的私訊核准 |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | 用於網頁驗證的 Cloudflare Turnstile 金鑰 |

## 本機 MCP（stdio） {#local-mcp}

個人使用時最簡單的方式。以機器人權杖的權限執行。

```sh title="Claude Code"
claude mcp add cordpilot -- node /path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs
```

```toml title="~/.codex/config.toml"
[mcp_servers.cordpilot]
command = "node"
args = ["/path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs"]
```

會從儲存庫根目錄讀取 `.env`。本機版預設為完整存取。

## 遠端 MCP 和主控台 {#remote}

使用 Discord 登入，也可供他人使用。

1. 在 Developer Portal → OAuth2 → Redirects 中新增 `{{origin}}/api/auth/callback/discord`
2. 設定 `DISCORD_CLIENT_ID`、`DISCORD_CLIENT_SECRET`、`BETTER_AUTH_SECRET` 和 `PUBLIC_URL`
3. 建置網頁應用程式並啟動 API

```sh
pnpm web:build
pnpm api
```

4. 在 AI 用戶端中新增 `{{origin}}/mcp`

## 機器人處理程序 {#bot-process}

```sh
pnpm bot
```

私訊核准、客服單、驗證、自動身分組、加入和離開訊息、安全、自動化規則和定期備份都需要機器人處於執行狀態。

## 公開執行 {#production}

- 絕不要在記錄中寫入 Cookie、驗證標頭、OAuth 查詢字串或 Webhook URL
- `BETTER_AUTH_SECRET` 產生後請勿變更。變更會使所有人登出，並中斷所有 AI 用戶端的連接
- 公開執行時，你就是營運者。請發布自己的服務條款和隱私權政策
