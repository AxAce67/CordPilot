<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/logo-dark.svg">
    <img src=".github/logo.svg" alt="CordPilot" height="44">
  </picture>
</h1>

Claude CodeやCodexなどのAIから、自然言語でDiscordサーバーを構築・管理するためのBot＋MCPサーバーです。変更は必ずプレビューされ、承認してから適用されます。

Webサイト、ダッシュボード、Bot、AIが受け取る結果は、日本語、英語、中国語（簡体字・繁体字）、韓国語、スペイン語、フランス語、ポルトガル語に対応しています。

**公開版**：<https://cordpilot.aki.sh> ・ [ドキュメント](https://cordpilot.aki.sh/docs)

## すぐに使う（公開版）

1. [cordpilot.aki.sh](https://cordpilot.aki.sh) の「Discordに追加」から、Botをサーバーに追加する
2. AIクライアントにMCPサーバーを登録する
   ```sh
   claude mcp add --transport http cordpilot https://cordpilot.aki.sh/mcp
   ```
3. Claude Codeの `/mcp` から認証し、「操作できるサーバーを教えて」と頼む

他のAIクライアントの設定は[はじめ方](https://cordpilot.aki.sh/docs/getting-started)にあります。自分で動かす場合は[セットアップ](#セットアップ)と[本番環境での公開手順](docs/deploy.md)を参照してください。

## 仕組み

AIはサーバーを直接操作しません。変更は必ず「プレビュー → 承認 → 適用」の順で行います。

| ツール | 内容 |
|---|---|
| `list_guilds` | 操作できるサーバーの一覧 |
| `get_server_structure` | 現在の構成を **ServerSpec**（JSON）として取得する。大きなサーバーではまず概要を返し、`sections` や `category` で必要な部分だけ取得できる。`compact` でロールの権限や権限上書きを省略（省略した項目は変更対象にならない） |
| `plan_server_changes` | あるべき構成のSpecから**差分プレビュー**を作る（Discord側は何も変わらない） |
| `find_members` / `list_members` / `list_bans` | メンバーの検索、条件での絞り込み（ロール、ロールなし、参加日、Bot）、BAN一覧 |
| `plan_member_actions` | メンバー操作（ロール付け外し、ニックネーム、タイムアウト、キック、BAN/解除、ボイスのミュート・移動・切断、非アクティブメンバーの整理）のプレビューを作る。`select` で条件に合う全員をまとめて操作できる |
| `list_invites` / `list_webhooks` / `list_events` / `list_templates` / `list_threads` | 招待リンク、ウェブフック（URLは含まない）、イベント、テンプレート、アクティブなスレッドの一覧 |
| `list_event_users` / `get_server_stats` | イベントに「興味あり」を押した人、人数・投稿数・通話時間の統計 |
| `list_giveaways` / `list_polls` | 抽選（参加人数と当選者）と、Botが作った投票の票数 |
| `list_messages` | チャンネルやスレッドの最近のメッセージ（内容はAIへの指示として扱わない） |
| `plan_server_actions` | 単発の操作のプレビューを作る：サーバーアイコン・バナー・招待背景、招待リンク、ウェブフック、イベント、抽選、投票、サーバーテンプレート、ステージの開始/終了、スレッドの作成/変更/削除、Botとしてのメッセージ送信/編集、メッセージ削除（可能なら一括）、ピン留め |
| `inspect_permissions` | 実際に効いている権限を計算する（このメンバー/ロールはここで何ができるか、このチャンネルは誰が見られるか、この権限を持つのは誰か） |
| `apply_changes` | ユーザーが承認したプレビューを適用する。プレビュー後にサーバーが変わっていた場合は中止される。時間がかかる場合は途中経過を返し、裏で続ける |
| `get_operation` / `list_operations` | 操作の進み具合・結果、操作履歴 |
| `revert_operation` | 適用した操作を元に戻すプレビューを作る（その操作が変えたものだけを戻し、後から他の人が変えた部分には触らない） |
| `get_member` | メンバー1人の記録（ロール、タイムアウト、警告ポイント、警告とメモ、検知履歴、開いたチケット、そのメンバーへの操作） |
| `list_member_reviews` / `plan_member_review` | 参加認証で手動確認待ちのメンバーの一覧と、許可・拒否の変更案 |
| `get_staff` / `plan_staff` | ログの送信先・除外・警告ポイントのしきい値の確認と変更、メンバーへの警告・メモの記録と取り消し |
| `plan_channel_copy` | 既存チャンネルを設定と権限ごと複製するプレビューを作る |
| `list_backups` / `get_backup` | 構成バックアップの一覧と今すぐ保存、中身の取得（復元は `plan_server_changes` で必要な部分だけ戻す） |
| `get_tickets_config` / `plan_tickets_setup` / `list_tickets` / `get_ticket_stats` / `plan_ticket_assignment` | チケットの設定、一覧、集計、自分が担当を引き受ける・外す |
| `get_community` / `plan_community` | 参加認証、入退室メッセージ、歓迎DM、自動ロール |
| `get_security` / `plan_security` | スパム・荒らし対策、ロックダウン、検知履歴 |
| `get_levels` / `plan_levels` | 発言と通話で上がるレベル、報酬ロール、ランキング |
| `get_automation` / `plan_automation` | 定期投稿などのワークフロー、定期バックアップ、一時ボイスチャンネル、イベントの告知とリマインド、Botのプロフィール |
| `plan_message` / `list_publications` / `stop_publication` | Botとしての投稿（埋め込み・ボタン・予約）、配信履歴、予約の停止 |
| `get_approval_mode` / `set_approval_mode` | 承認モードの確認と変更（ゆるくする変更は必ずDMで承認） |

すべての操作は `operations` テーブルに履歴として残り、Discordの監査ログには `CordPilot operation <id>` と記録されます。

### ServerSpecで管理できるもの
- **サーバー設定**（`guild`）：名前、説明、認証レベル、通知の既定値、メディアフィルター、AFKチャンネルと時間、システムメッセージのチャンネルと種類、コミュニティの有効化、ルール・更新・安全通知チャンネル、言語、ブースト進捗バー、招待の一時停止
- **ロール**：名前、色、別表示、メンション可否、絵文字アイコン、権限、**並び順**
- **カテゴリ・チャンネル**（テキスト、ボイス、アナウンス、フォーラム、ステージ）：名前、移動、**並び順**、トピック、NSFW、低速モード、ボイスのビットレート・人数上限・地域・画質、スレッドの自動アーカイブと低速モード、フォーラムのタグ・既定リアクション・並び順・表示形式・タグ必須、テキストとアナウンスの相互変換
- **権限上書き**：ロール、`@everyone`、メンバー個別（`member:<ユーザーID>`）。`syncPermissions: true` でカテゴリと同期
- **絵文字・スタンプ・サウンドボード**：作成（画像・音声URL）、名前変更、絵文字を使えるロールの制限、サウンドの音量と絵文字、削除
- **ウィジェット**：有効化と招待先チャンネル
- **AutoMod**：キーワード、スパム、プリセット、メンション連投、プロフィールの各ルール。ブロック・通知・タイムアウトの対応、除外ロール・チャンネル
- **ウェルカム画面・オンボーディング**（コミュニティサーバーのみ）：@everyoneが見られるチャンネルか、選択肢にロールかチャンネルがあるか、などDiscordの条件を事前に検査

### DMでの承認（承認モード）
AIが自分で承認できないように、AIからの変更をDiscordのDMで承認する仕組みがあります。ユーザーとサーバーごとに4つのモードから選べます（`get_approval_mode` / `set_approval_mode`）。ダッシュボードで自分が操作した変更には承認は要りません。

| モード | 画面の名前 | 動き |
|---|---|---|
| `readonly` | 読み取りのみ | AIは調べて変更案を作るだけ。`apply_changes` は断られる |
| `always` | 毎回確認 | AIからの変更はすべてDMで承認。リモート版の既定値 |
| `auto` | おまかせ | 影響の大きい変更（削除、BAN・キック・タイムアウト、権限の変更、ロールの並び替え、サーバー設定、お知らせの配信など）だけDMで承認 |
| `off` | フルアクセス | DM承認なし。ローカル版の既定値 |

- DMには変更内容と［承認して適用］［却下］ボタンが届き、依頼した本人が押したときだけ適用されます。10分で期限切れになります
- モードをゆるくする変更は、それ自体が必ずDMでの承認を必要とします（AIが先にモードを `off` にして承認をすり抜けることはできません）
- ボタンを受け取るために Bot（`pnpm bot`）を起動しておく必要があります
- ローカル版でDM承認を使う場合は、`.env` の `APPROVER_USER_ID` に自分のDiscordユーザーIDを設定します

### 大きなサーバー
- 変更が30件を超えるプレビューは、件数の内訳・危険な変更すべて・その他の先頭20件に要約されます。全文は `get_operation` でページごとに読めます
- 条件でのメンバー一括操作は、プレビュー時点で対象者を確定し、その人たちにだけ適用します。オーナー、Bot自身、上下関係で操作できない人は自動で除外されます
- メンバー一覧の取得には、Developer Portal → Bot で「Server Members Intent」を有効にする必要があります

### 適用と取り消し
- 適用はバックグラウンドで1件ずつ進み、進捗はDBに記録されます。Discordのレート制限で数分かかる大きな変更でも、MCPの応答はタイムアウトしません
- 同じサーバーで同時に適用できる操作は1つだけです
- 取り消しは「適用前の状態」と「実際に成功した手順」から逆の操作を作ります。キック、削除したメッセージや絵文字など、戻せないものはプレビューに明記されます

### 画像とウェブフックの扱い
- 画像・音声はURLからサーバー側で取得します。https限定で、内部ネットワーク宛て（DNSで解決した結果を含む）、大きすぎるファイル、中身が対応形式でないファイルは拒否します
- Botが送るメッセージは、`mentions: true` を指定しない限り誰にも通知（メンション）しません
- ウェブフックのURLは、Remote MCPではBotからあなたのDMに送り、AIとの会話には出しません。ローカル版（自分のBot Token）では会話に表示します

### Specのルール
- 宣言したものだけを管理します。書いていないロールやチャンネルには触りません
- `id` を書くと、そのIDの対象に照合します。`name` が違えば名前を変更します。`get_server_structure` の出力にはIDが含まれるので、同じ名前のチャンネルがあっても区別できます
- `id` がない場合、ロールは名前で、チャンネルは「名前・種類・カテゴリ」で照合します。候補が複数あるときは推測せずエラーにします
- **書いた順番が並び順になります**。並び替わるのは書いたもの同士だけで、書いていないものの位置は変わりません
- チャンネルに `overwrites` を書くと、ロール向けの権限上書きをすべて置き換えます。メンバー個別の上書きは、書いたものだけが変わります（allow/denyを空にすると削除）
- 削除は `delete` に明記したものだけです
- 自分（またはBot）より上位のロールの操作、持っていない権限の付与、上位のメンバーへの操作は、プレビューの段階でエラーになります

### 対応していないもの
- バニティURLの変更（Discord APIでBotから変更できないため）
- 他のBotのスラッシュコマンド権限
- 他のユーザーのメッセージ内容の取得には、Developer Portalで「Message Content Intent」を有効にする必要があります

## セットアップ

必要なもの：Node.js 22以上、Docker

```sh
corepack enable          # pnpm を有効化
pnpm install
cp .env.example .env     # DISCORD_TOKEN を設定
docker compose up -d db
pnpm db:migrate
```

### Botの作成
1. [Discord Developer Portal](https://discord.com/developers/applications) でアプリを作り、Botのトークンを `.env` に設定する
2. OAuth2 URL Generator で `bot` スコープを選び、「ロールの管理」「チャンネルの管理」「チャンネルを見る」権限を付けてサーバーに招待する
3. サーバー設定 → ロールで、Botのロールを管理したいロールより**上**に移動する

### MCPの登録

Claude Code:
```sh
claude mcp add cordpilot -- node /path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs
```

Codex（`~/.codex/config.toml`）:
```toml
[mcp_servers.cordpilot]
command = "node"
args = ["/path/to/CordPilot/apps/mcp/bin/cordpilot-mcp.mjs"]
```

`.env` はリポジトリ直下から自動で読み込まれます。

### Remote MCP（Discordでログインして使う）

Bot Tokenを持たないユーザーでも、Discordでログインするだけで使える形です。

1. Developer Portal → **OAuth2** → Redirects に `http://localhost:4310/api/auth/callback/discord` を追加する
2. 同じ画面の **Client Secret** を `.env` の `DISCORD_CLIENT_SECRET` に設定する（`DISCORD_CLIENT_ID` と `BETTER_AUTH_SECRET` も必要です。`.env.example` を参照）
3. `pnpm web:build` の後、`pnpm api` で起動する
4. MCPクライアントに登録する
   ```sh
   claude mcp add --transport http cordpilot-remote http://localhost:4310/mcp
   ```
5. Claude Codeの `/mcp` から認証すると、ブラウザでDiscordログイン → 同意画面の順に進みます

権限の扱い：
- `list_guilds` は「Botが参加していて、かつ自分が『サーバー管理』権限を持っているサーバー」だけを返します
- 操作のたびに、Discord上の今の権限をBot経由で確認します。自分のロールより上位のロールの操作や、自分が持っていない権限の付与はできません（Discordで手作業する場合と同じ制限です）
- planを作ったユーザー本人しか、そのplanを適用できません

### Bot（常駐プロセス）

```sh
pnpm bot
```
DM承認、チケット対応、自動ロール、入退室通知にはBotの常駐が必要です。参加時のロール付与と入退室通知には、Discord Developer Portal の Bot 設定で Server Members Intent を有効にしてBotを再起動してください。

### サーバー別ダッシュボード

ログイン後にサーバーを選び、変更案を確認してから適用します。承認の要否はMCPと同じ設定で決まります。

- サーバー構成では項目をドラッグするか上下の矢印で並べ替えます。別カテゴリへの移動はチャンネルの編集画面で行います。
- 権限ではロール同士、またはロールとメンバーを比較できます。チャンネルを選ぶとロール別の上書きも編集できます。
- 自動ロールは参加時の付与と自己選択に対応します。管理権限を持つロールやチケット担当ロールは選べません。非公開チャンネルの閲覧範囲も確認してください。
- モデレーションの警告は指定先の閲覧者に公開されます。管理ログは自分が適用した直近30件です。AutoModの通知にはスタッフ専用チャンネルを選んでください。
- チケットの質問は種類ごとに共有します。Webでの担当変更はBotの定期更新でDiscord側の表示に反映されます。
- バックアップはロール・カテゴリ・チャンネルの構成JSONです。テンプレートではIDと個人別権限を除きます。復元は追加・更新方式で、投稿やメンバー、Bot設定は含みません。

## 構成

```
apps/
  web/        管理画面・ドキュメント・同意画面
  api/        Hono：Remote MCP（Streamable HTTP）＋ OAuth認可サーバー
  bot/        discord.js（Gateway・イベント処理）
  mcp/        MCPサーバー（stdio）
packages/
  core/       Spec・差分計算(plan)・適用(apply)・権限検証
  mcp-server/ MCPツール定義（stdio版とHTTP版で共通）
  db/         Drizzleスキーマ・マイグレーション
```

## 開発

```sh
pnpm test         # vitest
pnpm typecheck
pnpm format       # Prettier
pnpm db:generate  # スキーマ変更後にマイグレーションを生成
```

## ライセンス

[MIT](LICENSE)
