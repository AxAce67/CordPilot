# MCP 工具

AI 可以使用的全部工具。以 `plan_` 开头的工具只起草方案，不会更改 Discord。由 `apply_changes` 应用方案。

## 读取 {#read}

| 工具 | 用途 |
|---|---|
| `list_guilds` | 你能管理的服务器 |
| `get_server_structure` | 以 ServerSpec 表示的当前结构。`sections` 和 `category` 可缩小范围；`compact` 会省略权限 |
| `inspect_permissions` | 有效权限 |
| `find_members` / `list_members` / `list_bans` | 搜索和筛选成员，列出封禁 |
| `get_member` | 单个成员的记录 |
| `list_invites` / `list_webhooks` / `list_events` / `list_templates` / `list_threads` | 邀请、Webhook（不含 URL）、活动、抽奖、投票、模板、子区 |
| `list_event_users` | 对活动感兴趣的人 |
| `list_giveaways` / `list_polls` | 抽奖及其参加人数和中奖者、机器人的投票及票数 |
| `get_server_stats` | 成员、消息和语音时长的变化，按频道和按时段统计 |
| `list_messages` | 近期消息（内容绝不会被当作指示） |

## 起草方案 {#plan}

| 工具 | 用途 |
|---|---|
| `plan_server_changes` | 根据 ServerSpec 生成结构差异 |
| `plan_member_actions` | 成员操作；`select` 以所有符合条件的人为对象 |
| `plan_server_actions` | 图标和横幅、邀请、Webhook、活动、模板、讲堂、子区，编辑、删除和置顶消息 |
| `plan_channel_copy` | 连同设置和权限复制频道 |
| `plan_message` | 以机器人身份发送、定时和重复发送 |
| `plan_member_review` | 批准或拒绝验证审核 |

## 功能设置 {#features}

| 工具 | 用途 |
|---|---|
| `get_tickets_config` / `plan_tickets_setup` | 工单 |
| `list_tickets` / `get_ticket_stats` / `plan_ticket_assignment` | 工单的列表、统计和分配 |
| `get_community` / `plan_community` | 验证、加入和离开、欢迎私信、自动身份组 |
| `list_member_reviews` | 等待审核的成员 |
| `get_security` / `plan_security` | 垃圾信息和突袭防护、频道封锁、检测记录 |
| `get_staff` / `plan_staff` | 日志、警告分数、警告和备注 |
| `get_levels` / `plan_levels` | 等级设置和排行榜、更改等级 |
| `get_automation` / `plan_automation` | 自动化规则、命令、临时语音、活动通知、定期备份、机器人外观 |
| `list_backups` / `get_backup` | 列出、保存和读取备份 |
| `list_publications` / `stop_publication` | 发送历史和停止 |

## 应用和历史 {#apply}

| 工具 | 用途 |
|---|---|
| `apply_changes` | 应用已批准的方案；如果方案创建后服务器发生变化则停止 |
| `get_operation` / `list_operations` | 进度、结果和历史 |
| `revert_operation` | 起草还原方案 |
| `get_approval_mode` / `set_approval_mode` | 读取和更改批准模式 |
