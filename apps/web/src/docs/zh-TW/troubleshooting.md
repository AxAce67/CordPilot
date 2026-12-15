# 疑難排解

## 清單中沒有某個伺服器 {#no-guild}

- 檢查 CordPilot 機器人是否在該伺服器中
- 檢查你在該伺服器是否擁有「管理伺服器」權限

## 收不到私訊 {#no-dm}

- 在 Discord 的隱私設定中，允許來自該伺服器成員的私訊
- 確認沒有封鎖 CordPilot 機器人
- 自行架設時，機器人（`pnpm bot`）必須在執行
- 如果 10 分鐘的核准已過期，請再次向 AI 提出請求。待核准的變更也顯示在主控台的「核准」中

## 顯示「沒有權限」 {#permission}

- 檢查要變更的身分組是否高於 CordPilot 的身分組
- 檢查你自己的身分組是否高於要變更的身分組
- 檢查你是否擁有想要授予的權限

## 顯示「預覽後伺服器發生了變化」 {#stale}

方案建立後有人變更了伺服器。請再次向 AI 提出請求，根據目前狀態重新草擬方案。

## 唯讀模式下無法套用 {#readonly}

你的核准模式是「唯讀」。請在主控台的「伺服器設定」中變更，或自己在主控台中套用。

## AI 用戶端無法連接 {#connect}

- 檢查 URL 是否為 `{{mcp}}`
- 從用戶端重新登入（Claude Code 用 `/mcp`，Codex 用 `codex mcp login cordpilot`）
- 檢查是否在[帳號設定](/dashboard/account)中中斷了連接

## 看不到成員或訊息內容 {#intents}

需要 Server Members Intent 或 Message Content Intent。請參閱[機器人權限和 Intent](/docs/permissions#intents)。

## 仍未解決 {#contact}

請在 [GitHub Issues](https://github.com/AxAce67/CordPilot/issues) 回報。附上伺服器 ID 或操作 ID 會有幫助。切勿發布權杖或 Webhook URL。
