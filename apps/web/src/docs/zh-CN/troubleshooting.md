# 故障排除

## 列表中没有某个服务器 {#no-guild}

- 检查 CordPilot 机器人是否在该服务器中
- 检查你在该服务器是否拥有“管理服务器”权限

## 收不到私信 {#no-dm}

- 在 Discord 的隐私设置中，允许来自该服务器成员的私信
- 确认没有屏蔽 CordPilot 机器人
- 自行托管时，机器人（`pnpm bot`）必须在运行
- 如果 10 分钟的批准已过期，请再次向 AI 提出请求。待批准的更改也显示在控制台的“批准”中

## 显示“没有权限” {#permission}

- 检查要更改的身份组是否高于 CordPilot 的身份组
- 检查你自己的身份组是否高于要更改的身份组
- 检查你是否拥有想要授予的权限

## 显示“预览后服务器发生了变化” {#stale}

方案创建后有人更改了服务器。请再次向 AI 提出请求，根据当前状态重新起草方案。

## 只读模式下无法应用 {#readonly}

你的批准模式是“只读”。请在控制台的“服务器设置”中更改，或自己在控制台中应用。

## AI 客户端无法连接 {#connect}

- 检查 URL 是否为 `{{mcp}}`
- 从客户端重新登录（Claude Code 用 `/mcp`，Codex 用 `codex mcp login cordpilot`）
- 检查是否在[账号设置](/dashboard/account)中断开了连接

## 看不到成员或消息内容 {#intents}

需要 Server Members Intent 或 Message Content Intent。请参阅[机器人权限和 Intent](/docs/permissions#intents)。

## 仍未解决 {#contact}

请在 [GitHub Issues](https://github.com/AxAce67/CordPilot/issues) 报告。附上服务器 ID 或操作 ID 会有帮助。切勿发布令牌或 Webhook URL。
