# 本番環境での公開手順

`docker-compose.prod.yml` は、DB（PostgreSQL 17）、API（サイト・ダッシュボード・Remote MCPを含む）、Botの3つを動かします。

## 準備

1. Developer Portal → OAuth2 → Redirects に `https://<ドメイン>/api/auth/callback/discord` を追加します。
2. Developer Portal → Bot で Server Members Intent と Message Content Intent を有効にします。
3. リポジトリ直下の `.env` に次の値を設定します。

   | 名前 | 内容 |
   |---|---|
   | `PUBLIC_URL` | `https://<ドメイン>` |
   | `POSTGRES_PASSWORD` | DBのパスワード。接続URLに入るので英数字だけにする |
   | `BETTER_AUTH_SECRET` | `openssl rand -base64 32` で作る。変えると全員のログインとAIクライアントの接続が切れる |
   | `DISCORD_TOKEN` / `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | Developer Portalの値 |

## 起動

```sh
docker compose -f docker-compose.prod.yml up -d --build
```

DBのマイグレーションはAPIとBotの起動時に自動で実行されます。

APIはホストにポートを公開しません。同じDockerネットワークのリバースプロキシから `api:4310` へ転送し、HTTPSで公開してください。`/mcp`、`/api/*`、`/.well-known/*` は共有キャッシュの対象から外します。

同じトークンのBotを2つ動かすと、反応が二重になります。開発用には別のDiscordアプリを用意してください。

## 確認

```sh
curl -fsS https://<ドメイン>/healthz
curl -fsS https://<ドメイン>/.well-known/oauth-protected-resource/mcp
claude mcp add --transport http cordpilot https://<ドメイン>/mcp
```

未認証の `/mcp` は401になります。認証後にAIから小さな変更を頼み、DMでの承認から適用まで通ることを確かめます。

## 更新と切り戻し

更新の前にDBをバックアップします。

```sh
docker compose -f docker-compose.prod.yml exec db pg_dump -U cordpilot cordpilot > backup.sql
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

マイグレーションは逆向きに戻せません。前のバージョンに戻すときは、更新前のバックアップも復元してください。DBを戻しても、Discordに適用済みの変更は元に戻りません。
