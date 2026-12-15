# ServerSpec

描述伺服器結構的 JSON。`get_server_structure` 傳回它，`plan_server_changes` 接收它。通常由 AI 撰寫；當出現問題或需要精確控制時，可參考本頁。

## 範例 {#example}

```json title="ServerSpec"
{
  "roles": [
    { "name": "Staff", "color": "#2f5bd3", "hoist": true, "permissions": ["ManageMessages", "ModerateMembers"] },
    { "name": "Member" }
  ],
  "categories": [
    {
      "name": "Support",
      "channels": [
        { "name": "help", "type": "text", "topic": "Ask here" },
        {
          "name": "staff-log",
          "type": "text",
          "overwrites": [
            { "target": "@everyone", "deny": ["ViewChannel"] },
            { "target": "Staff", "allow": ["ViewChannel"] }
          ]
        }
      ]
    }
  ]
}
```

## 鍵 {#keys}

| 鍵 | 含義 |
|---|---|
| `guild` | 伺服器整體設定 |
| `roles` | 身分組；排列順序（由上到下）即為層級 |
| `categories` | 類別及其 `channels` |
| `channels` | 不屬於任何類別的頻道 |
| `emojis` / `stickers` / `soundboard` | 表情符號、貼圖、音效 |
| `automod` | AutoMod 規則，依 ID 或名稱比對 |
| `welcomeScreen` / `onboarding` | 歡迎畫面和新成員引導（僅限社群伺服器，整體取代） |
| `delete` | 要刪除的身分組、頻道、表情符號等的名稱或 ID |

權限名稱使用 Discord 的名稱，例如 `ViewChannel`、`SendMessages` 和 `ManageRoles`。

## 比對方式 {#matching}

- 有 `id` 時，比對該 ID 的項目；`name` 不同則重新命名
- 沒有 `id` 時，身分組依名稱比對，頻道依名稱、類型和類別比對
- 如有多個候選，CordPilot 會拒絕執行，而不會猜測
- `get_server_structure` 包含 ID，因此同名頻道也能區分

## 順序 {#order}

**列出的順序就是顯示順序。** 只會調整列出項目之間的順序；未列出的項目保持原位。

## 權限覆寫 {#overwrites}

- 頻道的 `overwrites` 會取代其全部身分組覆寫權限
- 成員的覆寫（`member:<user ID>`）僅變更列出的部分；allow 和 deny 均為空時會移除
- `syncPermissions: true` 會與類別同步

## 刪除 {#delete}

只會刪除 `delete` 中列出的項目。在 spec 中省略某項絕不會將其刪除。

## 檢查 {#validation}

以下情況會在方案階段失敗：

- 管理高於你或機器人的身分組
- 授予你沒有的權限
- 對高於你的成員進行操作
- Discord 會拒絕的設定（例如歡迎畫面和新成員引導的條件）

## 圖片和音效 {#media}

圖示、表情符號、貼圖和音效以 URL 指定，由伺服器取得。僅允許 https；內部網路位址、過大的檔案和錯誤格式會被拒絕。
