# 自行托管

使用自己的机器人和数据库运行 CordPilot。需要 Node.js 22 或更高版本以及 Docker。

## 安装 {#install}

```sh
corepack enable
pnpm install
cp .env.example .env
docker compose up -d db
pnpm db:migrate
```

## 创建机器人 {#bot}

1. 在 [Discord Developer Portal](https://discord.com/developers/applications) 创建应用，并将机器人令牌填入 `.env` 的 `DISCORD_TOKEN`
2. 在 OAuth2 → URL Generator 中选择 `bot` 和 `applications.commands`，添加所需权限并邀请
3. 将机器人的身份组移到要管理的身份组之上
4. 开启所用功能需要的 Intent（[机器人权限和 Intent](/docs/permissions)）

## 环境变量 {#env}

| 变量 | 含义 |
|---|---|
| `DISCORD_TOKEN` | 机器人令牌 |
| `DATABASE_URL` | PostgreSQL 连接字符串 |
| `PUBLIC_URL` | 公开 URL，例如 `https://example.com`；API 和机器人使用相同的值 |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | OAuth2 的客户端 ID 和密钥 |
| `BETTER_AUTH_SECRET` | 用于登录和 MCP 认证的密钥。用 `openssl rand -base64 32` 生成并妥善保管 |
| `APPROVER_USER_ID` | 你的 Discord 用户 ID，用于本地版的私信批准 |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | 用于网页验证的 Cloudflare Turnstile 密钥 |

## 本地 MCP（stdio） {#local-mcp}

个人使用时最简单的方式。以机器人令牌的权限运行。

```sh title="Claude Code"
claude mcp add cordpilot -- node /path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs
```

```toml title="~/.codex/config.toml"
[mcp_servers.cordpilot]
command = "node"
args = ["/path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs"]
```

会从仓库根目录读取 `.env`。本地版默认为完全访问。

## 远程 MCP 和控制台 {#remote}

使用 Discord 登录，也可供他人使用。

1. 在 Developer Portal → OAuth2 → Redirects 中添加 `{{origin}}/api/auth/callback/discord`
2. 设置 `DISCORD_CLIENT_ID`、`DISCORD_CLIENT_SECRET`、`BETTER_AUTH_SECRET` 和 `PUBLIC_URL`
3. 构建网页应用并启动 API

```sh
pnpm web:build
pnpm api
```

4. 在 AI 客户端中添加 `{{origin}}/mcp`

## 机器人进程 {#bot-process}

```sh
pnpm bot
```

私信批准、工单、验证、自动身份组、加入和离开消息、安全、自动化规则和定期备份都需要机器人处于运行状态。

## 公开运行 {#production}

- 绝不要在日志中记录 Cookie、认证标头、OAuth 查询字符串或 Webhook URL
- `BETTER_AUTH_SECRET` 生成后请勿更改。更改会使所有人退出登录，并断开所有 AI 客户端
- 公开运行时，你就是运营者。请发布自己的服务条款和隐私政策
