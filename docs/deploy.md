# cordpilot.aki.sh 公開手順

この手順は未実行です。リリース対象のコミット、DBバックアップ、移行と切り戻しの担当者を確認し、運営者の承認を取ってから実施します。

## 公開前の確認

- Node 24、pnpm 10.34.9、PostgreSQL 17 を用意します。ユーザーの開発用DBや認証情報を本番に流用しません。
- 公式Botの運営者・連絡先、削除や開示の受付方法、保存期間、提供先・保管地域、施行日を確定します。規約とプライバシー文面をレビューし、草案表示を外します。Discord Developer Portalの規約・プライバシーURLに `https://cordpilot.aki.sh/terms` と `https://cordpilot.aki.sh/privacy` を設定します。
- [Discord Developer Policy](https://support-dev.discord.com/hc/en-us/articles/8563934450327-Discord-Developer-Policy) と [個人情報保護委員会のガイドライン](https://www.ppc.go.jp/personalinfo/legal/guidelines_tsusoku/) を確認します。AIクライアントへのメッセージ提供範囲と同意・削除手段、チケット記録の権限を運用に合わせて確認します。
- Discordの OAuth2 → Redirects に `https://cordpilot.aki.sh/api/auth/callback/discord` を追加して保存します。Botのロール順序、チャンネル権限と、会話記録に必要な Message Content、離脱検知に必要な Server Members を確認します。
- `.env.example` を元にサービス専用の秘密管理領域へ DATABASE_URL、DISCORD_CLIENT_ID、DISCORD_CLIENT_SECRET、DISCORD_TOKEN、BETTER_AUTH_SECRET を登録します。BETTER_AUTH_SECRET は十分な乱数で一度生成し、更新時も保持します。PUBLIC_URL は `https://cordpilot.aki.sh`、PORT は 4310 にします。ログにはCookie、認証ヘッダー、OAuthクエリ、Webhook URLを残しません。

## ビルドと切り替え

1. 承認されたリビジョンを新しいリリース用ディレクトリに配置します。
2. 次をリポジトリ直下で実行します。

   ```sh
   pnpm install --frozen-lockfile
   pnpm typecheck
   pnpm test
   pnpm web:build
   ```

3. APIとBotの書き込みを止め、DB全体をバックアップして復元可能か確認します。0006は旧認証テーブルを削除します。0008でチケットの形式フラグを廃止します。旧受付は次の設定適用時に再投稿されます。旧チケットの投稿は更新できないため、継続利用する場合は移行前に対応を完了してください。
4. `pnpm db:migrate` を実行します。APIを1インスタンスだけ `pnpm api` で起動し、Better Authのテーブル初期化と `curl -fsS http://127.0.0.1:4310/healthz` を確認します。別プロセスで `pnpm bot` を起動します。APIとBotをそれぞれサービス管理し、Botの二重起動を避けます。WebはAPIが apps/web/dist から配信します。
5. DNSとTLSを設定し、HTTPSで全パスをAPIへ転送します。Hostと元のHTTPSスキームを保持し、AuthorizationとCookieを通します。4310と5432は外部に公開しません。`/.well-known/*`、`/mcp`、`/api/*` はSPAへの書き換えや共有キャッシュを外します。OAuth登録とログインのレート制限を確認します。
6. 次の確認を行います。

   ```sh
   curl -fsS https://cordpilot.aki.sh/healthz
   curl -fsS https://cordpilot.aki.sh/.well-known/oauth-protected-resource/mcp
   curl -fsS https://cordpilot.aki.sh/.well-known/oauth-authorization-server/api/auth
   claude mcp add --transport http cordpilot-prod https://cordpilot.aki.sh/mcp
   ```

7. 未認証の /mcp と /api/v1/me は401になること、ログイン後の一覧と Claude Code の /mcp から認証した list_guilds の結果が一致することを確認します。テストサーバーに限定し、承認・却下・取り消し、DMによるモード変更、チケット作成から記録・評価までを確認します。

## 切り戻し

障害時は新規受付を止め、APIとBotを停止します。移行後の操作記録を別に保全してから、互換性を確認した直前のリリースへ戻します。スキーマが非互換なら運営者と復元時点を確認し、バックアップを別DBへ復元して接続を切り替えます。Discordに適用済みの変更や投稿済みの受付はDBを戻しても復元されません。操作履歴と実際のDiscordの状態を照合してから受付を再開します。
