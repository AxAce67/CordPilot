# ServerSpec

描述服务器结构的 JSON。`get_server_structure` 返回它，`plan_server_changes` 接收它。通常由 AI 编写；当出现问题或需要精确控制时，可参考本页。

## 示例 {#example}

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

## 键 {#keys}

| 键 | 含义 |
|---|---|
| `guild` | 服务器整体设置 |
| `roles` | 身份组；排列顺序（从上到下）即为层级 |
| `categories` | 类别及其 `channels` |
| `channels` | 不属于任何类别的频道 |
| `emojis` / `stickers` / `soundboard` | 表情、贴纸、声音 |
| `automod` | AutoMod 规则，按 ID 或名称匹配 |
| `welcomeScreen` / `onboarding` | 欢迎屏幕和新成员引导（仅限社区服务器，整体替换） |
| `delete` | 要删除的身份组、频道、表情等的名称或 ID |

权限名称使用 Discord 的名称，例如 `ViewChannel`、`SendMessages` 和 `ManageRoles`。

## 匹配方式 {#matching}

- 有 `id` 时，匹配该 ID 的项目；`name` 不同则重命名
- 没有 `id` 时，身份组按名称匹配，频道按名称、类型和类别匹配
- 如有多个候选，CordPilot 会拒绝执行，而不会猜测
- `get_server_structure` 包含 ID，因此同名频道也能区分

## 顺序 {#order}

**列出的顺序就是显示顺序。** 只会调整列出项目之间的顺序；未列出的项目保持原位。

## 权限覆盖 {#overwrites}

- 频道的 `overwrites` 会替换其全部身份组覆盖权限
- 成员的覆盖（`member:<user ID>`）仅更改列出的部分；allow 和 deny 均为空时会移除
- `syncPermissions: true` 会与类别同步

## 删除 {#delete}

只会删除 `delete` 中列出的项目。在 spec 中省略某项绝不会将其删除。

## 检查 {#validation}

以下情况会在方案阶段失败：

- 管理高于你或机器人的身份组
- 授予你没有的权限
- 对高于你的成员进行操作
- Discord 会拒绝的设置（例如欢迎屏幕和新成员引导的条件）

## 图片和声音 {#media}

图标、表情、贴纸和声音以 URL 指定，由服务器获取。仅允许 https；内部网络地址、过大的文件和错误格式会被拒绝。
