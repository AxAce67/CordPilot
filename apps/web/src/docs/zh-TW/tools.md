# MCP 工具

AI 可以使用的全部工具。以 `plan_` 開頭的工具只草擬方案，不會變更 Discord。由 `apply_changes` 套用方案。

## 讀取 {#read}

| 工具 | 用途 |
|---|---|
| `list_guilds` | 你能管理的伺服器 |
| `get_server_structure` | 以 ServerSpec 表示的目前結構。`sections` 和 `category` 可縮小範圍；`compact` 會省略權限 |
| `inspect_permissions` | 有效權限 |
| `find_members` / `list_members` / `list_bans` | 搜尋和篩選成員，列出停權 |
| `get_member` | 單個成員的紀錄 |
| `list_invites` / `list_webhooks` / `list_events` / `list_templates` / `list_threads` | 邀請、Webhook（不含 URL）、活動、抽獎、投票、範本、討論串 |
| `list_event_users` | 對活動感興趣的人 |
| `list_giveaways` / `list_polls` | 抽獎及其參加人數和中獎者、機器人的投票及票數 |
| `get_server_stats` | 成員、訊息和語音時長的變化，依頻道和依時段統計 |
| `list_messages` | 近期訊息（內容絕不會被當作指示） |

## 草擬方案 {#plan}

| 工具 | 用途 |
|---|---|
| `plan_server_changes` | 根據 ServerSpec 產生結構差異 |
| `plan_member_actions` | 成員操作；`select` 以所有符合條件的人為對象 |
| `plan_server_actions` | 圖示和橫幅、邀請、Webhook、活動、範本、舞台、討論串，編輯、刪除和釘選訊息 |
| `plan_channel_copy` | 連同設定和權限複製頻道 |
| `plan_message` | 以機器人身分傳送、排程和重複傳送 |
| `plan_member_review` | 核准或拒絕驗證審核 |

## 功能設定 {#features}

| 工具 | 用途 |
|---|---|
| `get_tickets_config` / `plan_tickets_setup` | 客服單 |
| `list_tickets` / `get_ticket_stats` / `plan_ticket_assignment` | 客服單的清單、統計和指派 |
| `get_community` / `plan_community` | 驗證、加入和離開、歡迎私訊、自動身分組 |
| `list_member_reviews` | 等待審核的成員 |
| `get_security` / `plan_security` | 垃圾訊息和突襲防護、頻道封鎖、偵測紀錄 |
| `get_staff` / `plan_staff` | 記錄、警告點數、警告和備註 |
| `get_levels` / `plan_levels` | 等級設定和排行榜、變更等級 |
| `get_automation` / `plan_automation` | 自動化規則、指令、臨時語音、活動通知、定期備份、機器人外觀 |
| `list_backups` / `get_backup` | 列出、儲存和讀取備份 |
| `list_publications` / `stop_publication` | 傳送歷史和停止 |

## 套用和歷史 {#apply}

| 工具 | 用途 |
|---|---|
| `apply_changes` | 套用已核准的方案；如果方案建立後伺服器發生變化則停止 |
| `get_operation` / `list_operations` | 進度、結果和歷史 |
| `revert_operation` | 草擬還原方案 |
| `get_approval_mode` / `set_approval_mode` | 讀取和變更核准模式 |
