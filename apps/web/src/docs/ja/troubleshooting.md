# 困ったとき

## サーバーが一覧に出ない {#no-guild}

- そのサーバーにCordPilotのBotが参加しているか確認します
- あなたがそのサーバーで「サーバー管理」権限を持っているか確認します

## DMが届かない {#no-dm}

- Discordの「プライバシー設定」で、そのサーバーのメンバーからのDMを許可します
- CordPilotのBotをブロックしていないか確認します
- セルフホストでは、Bot（`pnpm bot`）が動いている必要があります
- 承認の期限（10分）が切れていたら、もう一度AIに頼みます。ダッシュボードの「承認」からも確認できます

## 「権限がありません」と出る {#permission}

- 操作したいロールが、CordPilotのロールより上にないか確認します
- あなた自身のロールが、操作したいロールより上にあるか確認します
- 付けたい権限を、あなた自身が持っているか確認します

## 「プレビュー後にサーバーの状態が変わったため中止しました」と出る {#stale}

変更案を作ったあとに、誰かがサーバーを変えました。もう一度AIに頼んで、今の状態から変更案を作り直してください。

## 「読み取りのみ」で反映できない {#readonly}

承認モードが「読み取りのみ」になっています。ダッシュボードの「サーバー設定」で変えるか、ダッシュボードから自分で反映してください。

## AIクライアントがつながらない {#connect}

- URLが `{{mcp}}` になっているか確認します
- クライアントで認証をやり直します（Claude Codeなら `/mcp`、Codexなら `codex mcp login cordpilot`）
- [アカウント設定](/dashboard/account)で接続を解除していないか確認します

## メンバーやメッセージ本文が取れない {#intents}

Developer PortalでServer Members IntentやMessage Content Intentが必要です。[Botの権限とIntent](/docs/permissions#intents)を見てください。

## 解決しないとき {#contact}

[GitHub Issues](https://github.com/AxAce67/CordPilot/issues)で報告してください。サーバーIDや操作IDを書くと調べやすくなります。トークンやウェブフックのURLは書かないでください。
