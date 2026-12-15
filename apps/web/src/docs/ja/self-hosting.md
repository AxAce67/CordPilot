# セルフホスト

自分のBotとデータベースでCordPilotを動かす方法です。必要なもの：Node.js 22以上、Docker。

## インストール {#install}

```sh
corepack enable
pnpm install
cp .env.example .env
docker compose up -d db
pnpm db:migrate
```

## Botを作る {#bot}

1. [Discord Developer Portal](https://discord.com/developers/applications)でアプリを作り、Botのトークンを `.env` の `DISCORD_TOKEN` に設定します
2. OAuth2 → URL Generatorで `bot` と `applications.commands` を選び、必要な権限を付けてサーバーに招待します
3. Botのロールを、管理したいロールより上に移動します
4. 使う機能に合わせてIntentを有効にします（[Botの権限とIntent](/docs/permissions)）

## 環境変数 {#env}

| 変数 | 内容 |
|---|---|
| `DISCORD_TOKEN` | Botのトークン |
| `DATABASE_URL` | PostgreSQLの接続先 |
| `PUBLIC_URL` | 公開するURL（例 `https://example.com`）。APIとBotで同じにする |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | OAuth2のクライアントIDとシークレット |
| `BETTER_AUTH_SECRET` | ログインとMCP認証の秘密の値。`openssl rand -base64 32` で作り、変えない |
| `APPROVER_USER_ID` | ローカル版でDM承認を使うときの、自分のDiscordユーザーID |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Web認証に使うCloudflare Turnstileのキー |

## ローカルMCP（stdio） {#local-mcp}

自分だけで使う場合の、いちばん簡単な形です。Botトークンの権限で動きます。

```sh title="Claude Code"
claude mcp add cordpilot -- node /path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs
```

```toml title="~/.codex/config.toml"
[mcp_servers.cordpilot]
command = "node"
args = ["/path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs"]
```

`.env` はリポジトリ直下から自動で読み込まれます。ローカル版の承認モードの初期値は「フルアクセス」です。

## リモートMCPとダッシュボード {#remote}

Discordでログインして使う形です。ほかの人にも使ってもらえます。

1. Developer Portal → OAuth2 → Redirectsに `{{origin}}/api/auth/callback/discord` を追加します
2. `DISCORD_CLIENT_ID`、`DISCORD_CLIENT_SECRET`、`BETTER_AUTH_SECRET`、`PUBLIC_URL` を設定します
3. 画面をビルドして、APIを起動します

```sh
pnpm web:build
pnpm api
```

4. AIクライアントに `{{origin}}/mcp` を登録します

## Bot（常駐プロセス） {#bot-process}

```sh
pnpm bot
```

DM承認、チケット、参加認証、自動ロール、入退室通知、セキュリティ、ワークフロー、定期バックアップには、Botの常駐が必要です。

## 公開するとき {#production}

- ログにCookie、認証ヘッダー、OAuthのクエリ、ウェブフックのURLを残さないでください
- `BETTER_AUTH_SECRET` は一度作ったら変えないでください。変えるとログインとAIクライアントの接続がすべて切れます
- 公開すると、あなたがそのインスタンスの運営者になります。利用者向けの規約とプライバシーポリシーを用意してください
