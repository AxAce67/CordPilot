# 連接 AI 用戶端

CordPilot 支援附 OAuth 的遠端 MCP（Streamable HTTP）。新增 URL 後，首次連接會開啟瀏覽器，用於 Discord 登入和授權。

## 伺服器 URL {#url}

:::mcp-url

## 各用戶端的設定 {#clients}

:::clients

## 登入流程 {#auth}

1. 用戶端連接後發現需要登入，並開啟瀏覽器
2. 用 Discord 登入。CordPilot 會讀取你的帳號和所在的伺服器
3. 在授權頁面確認要允許的應用程式，然後允許
4. 返回用戶端，即可使用工具

> CordPilot 只能操作**機器人所在且你擁有「管理伺服器」權限的伺服器**。

## 中斷連接 {#revoke}

請使用[帳號設定](/dashboard/account)中的「已連接的 AI 應用程式」。存取會立即停止。再次使用該應用程式需要重新授權。

## 在本機執行（stdio） {#stdio}

使用自己的機器人權杖時，可將 MCP 伺服器註冊為本機命令。請參閱[自行架設](/docs/self-hosting#local-mcp)。
