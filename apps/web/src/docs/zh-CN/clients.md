# 连接 AI 客户端

CordPilot 支持带 OAuth 的远程 MCP（Streamable HTTP）。添加 URL 后，首次连接会打开浏览器，用于 Discord 登录和授权。

## 服务器 URL {#url}

:::mcp-url

## 各客户端的设置 {#clients}

:::clients

## 登录流程 {#auth}

1. 客户端连接后发现需要登录，并打开浏览器
2. 用 Discord 登录。CordPilot 会读取你的账号和所在的服务器
3. 在授权页面确认要允许的应用，然后允许
4. 返回客户端，即可使用工具

> CordPilot 只能操作**机器人所在且你拥有“管理服务器”权限的服务器**。

## 断开连接 {#revoke}

请使用[账号设置](/dashboard/account)中的“已连接的 AI 应用”。访问会立即停止。再次使用该应用需要重新授权。

## 在本地运行（stdio） {#stdio}

使用自己的机器人令牌时，可将 MCP 服务器注册为本地命令。请参阅[自行托管](/docs/self-hosting#local-mcp)。
