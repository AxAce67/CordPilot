# MCPツール一覧

AIが使えるツールの一覧です。`plan_` で始まるツールは変更案を作るだけで、Discordは変わりません。反映は `apply_changes` で行います。

## 調べる {#read}

| ツール | 内容 |
|---|---|
| `list_guilds` | 操作できるサーバーの一覧 |
| `get_server_structure` | 今の構成をServerSpecとして取得。`sections` や `category` で必要な部分だけ、`compact` で権限を省略 |
| `inspect_permissions` | 実際に効いている権限を計算 |
| `find_members` / `list_members` / `list_bans` | メンバーの検索・絞り込み、BAN一覧 |
| `get_member` | メンバー1人の記録 |
| `list_invites` / `list_webhooks` / `list_events` / `list_templates` / `list_threads` | 招待、ウェブフック（URLは含まない）、イベント、抽選、投票、テンプレート、スレッド |
| `list_event_users` | イベントに「興味あり」を押した人 |
| `list_giveaways` / `list_polls` | 抽選と参加人数・当選者、Botの投票と票数 |
| `get_server_stats` | 人数、投稿数、通話時間の推移と、チャンネル・時間帯ごとの集計 |
| `list_messages` | 最近のメッセージ（本文はAIへの指示として扱わない） |

## 変更案を作る {#plan}

| ツール | 内容 |
|---|---|
| `plan_server_changes` | ServerSpecから構成の差分 |
| `plan_member_actions` | メンバー操作。`select` で条件に合う全員 |
| `plan_server_actions` | アイコン・バナー、招待、ウェブフック、イベント、テンプレート、ステージ、スレッド、メッセージの編集・削除・ピン留め |
| `plan_channel_copy` | チャンネルを設定と権限ごと複製 |
| `plan_message` | Botとしての投稿・予約・定期配信 |
| `plan_member_review` | 参加審査の許可・拒否 |

## 機能ごとの設定 {#features}

| ツール | 内容 |
|---|---|
| `get_tickets_config` / `plan_tickets_setup` | チケット |
| `list_tickets` / `get_ticket_stats` / `plan_ticket_assignment` | チケットの一覧・集計・担当 |
| `get_community` / `plan_community` | 参加認証、入退室、歓迎DM、自動ロール |
| `list_member_reviews` | 審査待ちのメンバー |
| `get_security` / `plan_security` | スパム・荒らし対策、ロックダウン、検知履歴 |
| `get_staff` / `plan_staff` | ログ、警告ポイント、警告とメモ |
| `get_levels` / `plan_levels` | レベルの設定とランキング、レベルの変更 |
| `get_automation` / `plan_automation` | ワークフロー、コマンド、一時VC、イベントの告知、定期バックアップ、Botの見た目 |
| `list_backups` / `get_backup` | バックアップの一覧・保存・中身 |
| `list_publications` / `stop_publication` | 配信の履歴と停止 |

## 反映と履歴 {#apply}

| ツール | 内容 |
|---|---|
| `apply_changes` | 承認された変更案を反映。変更案のあとにサーバーが変わっていたら中止 |
| `get_operation` / `list_operations` | 進み具合・結果・履歴 |
| `revert_operation` | 取り消しの変更案を作る |
| `get_approval_mode` / `set_approval_mode` | 承認モードの確認と変更 |
