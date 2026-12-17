import type { HomeContent } from "../content";

const content: HomeContent = {
  hero: {
    title: "能由你的 AI\n操作的 Discord 機器人。",
    lead: "向 Claude Code 或 Codex 提出需求，CordPilot 會草擬變更方案。在你檢視並核准之前，伺服器不會有任何變化。",
    invite: "新增至 Discord",
    dashboard: "主控台",
  },
  demo: {
    added: {
      name: "客服",
      added: true,
      channels: [
        {
          name: "諮詢",
          added: true,
        },
        {
          name: "受理記錄",
          added: true,
          locked: true,
        },
      ],
    },
    dm: {
      approve: "核准",
      decline: "拒絕",
    },
  },
  clients: "適用於所有支援遠端 MCP 的 AI",
  chat: {
    approved: "已在私訊中核准",
    items: [
      {
        tab: "諮詢窗口",
        ask: "建立一個諮詢窗口。記錄只有 Staff 能看到。",
        calls: [
          {
            tool: "get_server_structure",
            args: "",
            out: "4 個類別 · 18 個頻道 · 找到 Staff 身分組",
            ms: 210,
          },
          {
            tool: "plan_server_changes",
            args: "support desk",
            out: "+ 客服  + #諮詢  + #受理記錄（僅 Staff）",
            ms: 64,
          },
          {
            tool: "apply_changes",
            args: "op_7f3a",
            out: "已套用 3 項變更",
            ms: 1840,
            approved: true,
          },
        ],
        answer: "已建立 #諮詢 和 #受理記錄。只有 Staff 能看到 #受理記錄。",
        preview: {
          kind: "channels",
          categories: [
            {
              name: "客服",
              added: true,
              channels: [
                {
                  name: "諮詢",
                  added: true,
                },
                {
                  name: "受理記錄",
                  added: true,
                  locked: true,
                },
              ],
            },
          ],
        },
      },
      {
        tab: "權限",
        ask: "誰能看到 #staff？",
        calls: [
          {
            tool: "inspect_permissions",
            args: "#staff",
            out: "可檢視：Staff、Admin · 不可檢視：@everyone、Member",
            ms: 86,
          },
        ],
        answer: "只有 Staff 和 Admin 身分組能看到 #staff。沒有做任何變更。",
        preview: {
          kind: "list",
          title: "能看到 #staff 的人",
          rows: [
            {
              label: "Staff",
              value: "由身分組允許",
              ok: true,
            },
            {
              label: "Admin",
              value: "管理員",
              ok: true,
            },
            {
              label: "Member",
              value: "不允許",
              ok: false,
            },
            {
              label: "@everyone",
              value: "禁止檢視",
              ok: false,
            },
          ],
        },
      },
      {
        tab: "垃圾訊息",
        ask: "開啟垃圾訊息防護。洗連結的人禁言 10 分鐘。",
        calls: [
          {
            tool: "get_security",
            args: "",
            out: "垃圾訊息防護：關閉 · 危險連結：關閉",
            ms: 38,
          },
          {
            tool: "plan_security",
            args: "links → timeout 10m",
            out: "開啟垃圾訊息防護 · 洗連結禁言 10 分鐘",
            ms: 22,
          },
          {
            tool: "apply_changes",
            args: "op_91c2",
            out: "已套用 2 項變更",
            ms: 960,
            approved: true,
          },
        ],
        answer: "已開啟垃圾訊息防護。洗連結的人會被禁言 10 分鐘。",
        preview: {
          kind: "message",
          time: "#mod-log",
          color: "#da373c",
          title: "偵測到垃圾訊息",
          body: "已刪除 @spam_bot 的 5 則訊息，並禁言 10 分鐘。",
        },
      },
      {
        tab: "整理成員",
        ask: "把 30 天沒發言的人的 Active 身分組移除。",
        calls: [
          {
            tool: "find_members",
            args: "role=Active · quiet 30d",
            out: "37 名成員符合",
            ms: 640,
          },
          {
            tool: "plan_member_actions",
            args: "−Active × 37",
            out: "移除 37 名成員的身分組",
            ms: 41,
          },
          {
            tool: "apply_changes",
            args: "op_5d19",
            out: "已更新 37 名成員",
            ms: 2310,
            approved: true,
          },
        ],
        answer: "已移除 37 名成員的 Active 身分組。隨時可以在歷史中復原。",
        preview: {
          kind: "list",
          title: "已移除 Active 身分組",
          rows: [
            {
              label: "haru",
              value: "最後發言：42 天前",
              ok: false,
            },
            {
              label: "mio",
              value: "最後發言：35 天前",
              ok: false,
            },
            {
              label: "kei",
              value: "最後發言：31 天前",
              ok: false,
            },
            {
              label: "另外 34 人",
              value: "",
              ok: false,
            },
          ],
        },
      },
      {
        tab: "歡迎",
        ask: "有新成員加入時，用私訊引導他們看 #rules。",
        calls: [
          {
            tool: "get_community",
            args: "",
            out: "加入訊息：關閉 · 歡迎私訊：關閉",
            ms: 31,
          },
          {
            tool: "plan_community",
            args: "welcome dm",
            out: "開啟歡迎私訊 · 附上 #rules",
            ms: 19,
          },
          {
            tool: "apply_changes",
            args: "op_2b8d",
            out: "已套用 1 項變更",
            ms: 420,
            approved: true,
          },
        ],
        answer: "新成員現在會收到引導檢視 #rules 的私訊。",
        preview: {
          kind: "message",
          time: "私訊",
          color: "#5865f2",
          title: "歡迎來到 Game Club！",
          body: "請先閱讀 #rules，再選擇身分組。",
        },
      },
    ],
  },
  flow: {
    label: "使用流程",
    title: "提出、檢查、套用。",
    steps: [
      {
        title: "向 AI 提出需求",
        body: "用平常的話說出想做的事，例如「新增驗證」。",
      },
      {
        title: "檢視方案",
        body: "清楚看到會新增、變更或刪除什麼。此時還沒有任何變化。",
      },
      {
        title: "核准並套用",
        body: "核准後變更才會生效。之後發現問題，可以在歷史中還原。",
      },
    ],
    ask: "新增驗證。按下按鈕後授予 Member 身分組。",
    plan: {
      title: "方案 · 3 項變更",
      rows: [
        {
          sign: "+",
          kind: "頻道",
          name: "#verify",
        },
        {
          sign: "~",
          kind: "權限",
          name: "@everyone",
          note: "僅 #verify",
        },
        {
          sign: "+",
          kind: "面板",
          name: "驗證按鈕",
          note: "授予 Member",
        },
      ],
    },
    result: {
      title: "歡迎來到 Game Club",
      body: "按下方按鈕即可看到所有頻道。",
      button: "驗證",
    },
  },
  dashboard: {
    label: "主控台",
    title: "今天不用 AI？\n那就用主控台。",
    lead: "所有功能也可以在瀏覽器中設定。和透過 AI 一樣，儲存前會先預覽變更。",
    points: [
      {
        title: "入門",
        body: "依建議順序開啟垃圾訊息防護、記錄和備份。",
      },
      {
        title: "成員操作",
        body: "依名稱搜尋成員，進行警告、禁言或檢視紀錄。",
      },
      {
        title: "變更歷史",
        body: "檢視誰在何時變更了什麼，一鍵即可復原。",
      },
    ],
    mock: {
      server: "Game Club",
      mode: "核准模式：僅影響較大的操作",
      search: "搜尋工具或頻道",
      stats: [
        ["頻道", "29"],
        ["身分組", "12"],
        ["處理中的客服單", "3"],
        ["待核准", "1"],
      ],
      set: "設定",
    },
  },
  tickets: {
    label: "客服單",
    title: "諮詢窗口也能這樣建立",
    lead: "按下按鈕後，會開啟只有本人和工作人員能看到的頻道。從受理到解決和紀錄，全部包含。",
    points: [
      {
        title: "依類型設定表單",
        body: "可以為每種類型決定先問什麼，例如訂單編號或裝置。",
      },
      {
        title: "負責人與優先順序",
        body: "工作人員接手客服單，並標記緊急的客服單。",
      },
      {
        title: "解決確認",
        body: "工作人員關閉客服單前，由建立者確認已解決。",
      },
      {
        title: "紀錄和評價",
        body: "關閉後，對話紀錄會傳送到記錄頻道和建立者，並請求評價。",
      },
      {
        title: "外觀和措辭由你決定",
        body: "每個面板、訊息和按鈕的文字和顏色都可以變更。",
      },
    ],
    panel: {
      time: "今天 10:15",
      title: "客服",
      description: "有關購買的問題請從這裡諮詢。\n請選擇符合的按鈕。",
      buttons: ["訂單", "回報錯誤", "其他"],
    },
    opened: {
      time: "今天 14:31",
      mention: "@haru，感謝你的聯絡。",
      title: "訂單 · #0042",
      description: "工作人員很快就會回覆你。",
      fields: [
        {
          name: "訂單編號",
          value: "A-20931",
          inline: true,
        },
        {
          name: "優先順序",
          value: "一般",
          inline: true,
        },
        {
          name: "問題",
          value: "收到的商品顏色與訂購的不同。",
        },
      ],
      footer: "負責人：未定",
      buttons: ["接手", "優先順序", "關閉"],
    },
  },
  capabilities: {
    label: "功能",
    title: "能做什麼",
    groups: [
      {
        title: "結構",
        items: [
          "建立和排序身分組、類別和頻道",
          "各頻道的權限，以及誰能看到什麼",
          "伺服器設定、表情符號、貼圖、音效板",
          "備份和還原結構",
        ],
      },
      {
        title: "社群",
        items: [
          "加入和離開訊息、歡迎私訊",
          "加入時授予和可自選的身分組",
          "新成員驗證",
          "諮詢客服單",
          "附通知和提醒的活動",
          "抽獎和投票",
          "透過訊息和語音升級，並獲得獎勵身分組",
        ],
      },
      {
        title: "安全",
        items: ["偵測垃圾訊息、突襲和危險連結", "警告及依點數處理", "禁言、踢出和停權", "活動記錄", "訊息和語音統計"],
      },
      {
        title: "營運",
        items: ["以機器人身分傳送和排程訊息", "在固定時間發布", "臨時語音頻道", "所有變更都有歷史並可還原"],
      },
    ],
    scenes: {
      welcome: {
        text: "歡迎，@haru！請先閱讀 #rules，再選擇身分組。",
        roles: ["遊戲", "繪畫", "閒聊"],
      },
      alert: {
        title: "偵測到垃圾訊息",
        body: "已刪除 @spam_bot 的 5 則訊息，並禁言 10 分鐘。",
      },
      post: {
        time: "排程 · 週一 9:00",
        title: "本週安排",
        body: "週三 21:00 在語音頻道舉行遊戲之夜。",
      },
    },
  },
  setup: {
    label: "開始使用",
    title: "幾分鐘即可開始",
    lead: "只需使用 Discord 登入。不需要機器人權杖，也不需要 AI 的 API 金鑰。",
    steps: [
      [
        "新增機器人",
        "將 CordPilot 新增到你想管理的伺服器。你需要在該伺服器擁有「管理伺服器」權限。",
        "/docs/permissions",
      ],
      [
        "連接 AI",
        "在 AI 用戶端中註冊 CordPilot 的 URL。首次使用會開啟瀏覽器，用 Discord 登入並允許存取。",
        "/docs/clients",
      ],
      [
        "選擇核准方式",
        "決定 AI 的變更套用前要檢查到什麼程度。初始為「每次詢問」，每項變更都透過私訊核准。",
        "/docs/approval-modes",
      ],
      ["直接提問", "先問問伺服器的情況，再提出變更。每項變更套用前都會顯示預覽。", "/docs/tools"],
    ],
    checks: [
      "新增後，請在「伺服器設定 → 身分組」中將 CordPilot 的身分組移到它要管理的身分組之上",
      "請允許來自該伺服器成員的私訊，以便收到核准訊息",
    ],
    modes: [
      ["唯讀", "檢視和草擬變更，絕不套用"],
      ["每次詢問", "每項變更套用前都透過私訊核准"],
      ["自動", "僅核准刪除、停權、權限變更等影響較大的變更"],
      ["完整存取", "無需核准直接套用"],
    ],
    prompts: [
      ["檢視", ["總結一下這個伺服器的結構", "誰能看到 #general？", "列出最近加入的成員"]],
      ["變更", ["為新成員新增一個歡迎頻道", "開啟垃圾訊息防護：刪除洗版訊息並禁言 5 分鐘", "建立一個諮詢客服單窗口"]],
    ],
    more: "了解更多",
    guide: "閱讀入門指南",
  },
  safety: {
    label: "安全",
    title: "AI 只能做\n你能做的事。",
    items: [
      {
        title: "在你的權限範圍內",
        body: "每次操作都會檢查你在該伺服器的權限。你無法管理的伺服器完全碰不到。",
      },
      {
        title: "核准方式由你選擇",
        body: "唯讀、每次詢問、自動或完整存取。放寬此設定本身也需要在私訊中核准。",
      },
      {
        title: "一律先預覽",
        body: "每項變更都可以在套用前檢視，套用後也能從歷史中復原。",
      },
      {
        title: "文字絕不是命令",
        body: "訊息內容會標記為外部輸入再交給 AI，因此訊息中寫的指示不會被執行。",
      },
    ],
    dm: {
      time: "今天 14:02",
      title: "核准變更",
      description: "Claude Code 請求進行以下變更。",
      fields: [
        {
          name: "伺服器",
          value: "Game Club",
          inline: true,
        },
        {
          name: "變更",
          value: "3 項（頻道、權限、面板）",
          inline: true,
        },
        {
          name: "需求",
          value: "新增驗證。按下按鈕後授予 Member 身分組。",
        },
      ],
    },
  },
  compare: {
    title: "與其他管理機器人的差異",
    lead: "不必每個功能都新增一個機器人，也不必再學一套設定頁面。",
    columns: ["多數管理機器人", "CordPilot"],
    rows: [
      ["進行設定", "學習指令和設定頁面", "用平常的話提出"],
      ["套用之前", "變更立即生效", "檢視方案並核准"],
      ["復原", "手動修復", "從歷史中還原"],
      ["更多功能", "再新增一個機器人", "一個機器人全部搞定"],
      ["價格", "部分功能往往收費", "免費，且程式碼公開"],
    ],
  },
  faq: {
    label: "常見問題",
    title: "疑問解答",
    items: [
      {
        q: "要收費嗎？",
        a: "官方機器人和 MCP 伺服器是免費的。AI 的用量包含在你所用 AI 的方案中，例如 Claude Code 或 Codex。",
      },
      {
        q: "需要 API 金鑰或機器人權杖嗎？",
        a: "不需要。用 Discord 登入即可。只有自行架設時才需要準備自己的機器人。",
      },
      {
        q: "可以使用哪些 AI 用戶端？",
        a: "任何支援遠端 MCP 的用戶端，例如 Claude Code、Codex 和 Claude 應用程式。",
      },
      {
        q: "機器人需要哪些權限？",
        a: "它以管理員身分新增，以便變更頻道和身分組。它只會執行你提出並確認過的變更。",
      },
      {
        q: "我伺服器裡的其他成員可以使用嗎？",
        a: "只有能管理伺服器的人可以使用，且所有操作都受其本人的 Discord 權限限制。",
      },
      {
        q: "會儲存哪些資料？",
        a: "變更歷史和變更前的狀態（用於復原），以及客服單設定和編號、負責人、表單回答等紀錄。操作中可能包含訊息內容。客服單的對話紀錄只會以檔案形式傳送到記錄頻道和建立者。",
      },
      {
        q: "可以自行架設嗎？",
        a: "可以。所有程式碼都已公開，只要有 Node.js 和 PostgreSQL 就能執行。",
      },
    ],
  },
  final: {
    title: "先在測試伺服器上試試。",
    body: "新增至 Discord，連接 AI，幾分鐘就能開始使用。",
  },
};

export default content;
