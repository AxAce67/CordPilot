import type { HomeContent } from "../content";

const content: HomeContent = {
  hero: {
    title: "能由你的 AI\n操作的 Discord 机器人。",
    lead: "向 Claude Code 或 Codex 提出需求，CordPilot 会起草更改方案。在你查看并批准之前，服务器不会有任何变化。",
    invite: "添加到 Discord",
    dashboard: "控制台",
  },
  demo: {
    added: {
      name: "支持",
      added: true,
      channels: [
        {
          name: "咨询",
          added: true,
        },
        {
          name: "受理日志",
          added: true,
          locked: true,
        },
      ],
    },
    dm: {
      approve: "批准",
      decline: "拒绝",
    },
  },
  clients: "适用于所有支持远程 MCP 的 AI",
  chat: {
    approved: "已在私信中批准",
    items: [
      {
        tab: "咨询窗口",
        ask: "创建一个咨询窗口。日志只有 Staff 能看到。",
        calls: [
          {
            tool: "get_server_structure",
            args: "",
            out: "4 个类别 · 18 个频道 · 找到 Staff 身份组",
            ms: 210,
          },
          {
            tool: "plan_server_changes",
            args: "support desk",
            out: "+ 支持  + #咨询  + #受理日志（仅 Staff）",
            ms: 64,
          },
          {
            tool: "apply_changes",
            args: "op_7f3a",
            out: "已应用 3 项更改",
            ms: 1840,
            approved: true,
          },
        ],
        answer: "已创建 #咨询 和 #受理日志。只有 Staff 能看到 #受理日志。",
        preview: {
          kind: "channels",
          categories: [
            {
              name: "支持",
              added: true,
              channels: [
                {
                  name: "咨询",
                  added: true,
                },
                {
                  name: "受理日志",
                  added: true,
                  locked: true,
                },
              ],
            },
          ],
        },
      },
      {
        tab: "权限",
        ask: "谁能看到 #staff？",
        calls: [
          {
            tool: "inspect_permissions",
            args: "#staff",
            out: "可查看：Staff、Admin · 不可查看：@everyone、Member",
            ms: 86,
          },
        ],
        answer: "只有 Staff 和 Admin 身份组能看到 #staff。没有做任何更改。",
        preview: {
          kind: "list",
          title: "能看到 #staff 的人",
          rows: [
            {
              label: "Staff",
              value: "由身份组允许",
              ok: true,
            },
            {
              label: "Admin",
              value: "管理员",
              ok: true,
            },
            {
              label: "Member",
              value: "不允许",
              ok: false,
            },
            {
              label: "@everyone",
              value: "禁止查看",
              ok: false,
            },
          ],
        },
      },
      {
        tab: "垃圾信息",
        ask: "开启垃圾信息防护。刷链接的人禁言 10 分钟。",
        calls: [
          {
            tool: "get_security",
            args: "",
            out: "垃圾信息防护：关闭 · 危险链接：关闭",
            ms: 38,
          },
          {
            tool: "plan_security",
            args: "links → timeout 10m",
            out: "开启垃圾信息防护 · 刷链接禁言 10 分钟",
            ms: 22,
          },
          {
            tool: "apply_changes",
            args: "op_91c2",
            out: "已应用 2 项更改",
            ms: 960,
            approved: true,
          },
        ],
        answer: "已开启垃圾信息防护。刷链接的人会被禁言 10 分钟。",
        preview: {
          kind: "message",
          time: "#mod-log",
          color: "#da373c",
          title: "检测到垃圾信息",
          body: "已删除 @spam_bot 的 5 条消息，并禁言 10 分钟。",
        },
      },
      {
        tab: "整理成员",
        ask: "把 30 天没发言的人的 Active 身份组移除。",
        calls: [
          {
            tool: "find_members",
            args: "role=Active · quiet 30d",
            out: "37 名成员符合",
            ms: 640,
          },
          {
            tool: "plan_member_actions",
            args: "−Active × 37",
            out: "移除 37 名成员的身份组",
            ms: 41,
          },
          {
            tool: "apply_changes",
            args: "op_5d19",
            out: "已更新 37 名成员",
            ms: 2310,
            approved: true,
          },
        ],
        answer: "已移除 37 名成员的 Active 身份组。随时可以在历史中撤销。",
        preview: {
          kind: "list",
          title: "已移除 Active 身份组",
          rows: [
            {
              label: "haru",
              value: "最后发言：42 天前",
              ok: false,
            },
            {
              label: "mio",
              value: "最后发言：35 天前",
              ok: false,
            },
            {
              label: "kei",
              value: "最后发言：31 天前",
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
        tab: "欢迎",
        ask: "有新成员加入时，用私信引导他们看 #rules。",
        calls: [
          {
            tool: "get_community",
            args: "",
            out: "加入消息：关闭 · 欢迎私信：关闭",
            ms: 31,
          },
          {
            tool: "plan_community",
            args: "welcome dm",
            out: "开启欢迎私信 · 附上 #rules",
            ms: 19,
          },
          {
            tool: "apply_changes",
            args: "op_2b8d",
            out: "已应用 1 项更改",
            ms: 420,
            approved: true,
          },
        ],
        answer: "新成员现在会收到引导查看 #rules 的私信。",
        preview: {
          kind: "message",
          time: "私信",
          color: "#5865f2",
          title: "欢迎来到 Game Club！",
          body: "请先阅读 #rules，再选择身份组。",
        },
      },
    ],
  },
  flow: {
    label: "使用流程",
    title: "提出、检查、应用。",
    steps: [
      {
        title: "向 AI 提出需求",
        body: "用平常的话说出想做的事，例如“添加验证”。",
      },
      {
        title: "查看方案",
        body: "清楚看到会新增、更改或删除什么。此时还没有任何变化。",
      },
      {
        title: "批准并应用",
        body: "批准后更改才会生效。之后发现问题，可以在历史中还原。",
      },
    ],
    ask: "添加验证。按下按钮后授予 Member 身份组。",
    plan: {
      title: "方案 · 3 项更改",
      rows: [
        {
          sign: "+",
          kind: "频道",
          name: "#verify",
        },
        {
          sign: "~",
          kind: "权限",
          name: "@everyone",
          note: "仅 #verify",
        },
        {
          sign: "+",
          kind: "面板",
          name: "验证按钮",
          note: "授予 Member",
        },
      ],
    },
    result: {
      title: "欢迎来到 Game Club",
      body: "按下方按钮即可看到所有频道。",
      button: "验证",
    },
  },
  dashboard: {
    label: "控制台",
    title: "今天不用 AI？\n那就用控制台。",
    lead: "所有功能也可以在浏览器中设置。和通过 AI 一样，保存前会先预览更改。",
    points: [
      {
        title: "入门",
        body: "按推荐顺序开启垃圾信息防护、日志和备份。",
      },
      {
        title: "成员操作",
        body: "按名称搜索成员，进行警告、禁言或查看记录。",
      },
      {
        title: "更改历史",
        body: "查看谁在何时更改了什么，一键即可撤销。",
      },
    ],
    mock: {
      server: "Game Club",
      mode: "批准模式：仅影响较大的操作",
      search: "搜索工具或频道",
      stats: [
        ["频道", "29"],
        ["身份组", "12"],
        ["处理中的工单", "3"],
        ["待批准", "1"],
      ],
      set: "设置",
    },
  },
  tickets: {
    label: "工单",
    title: "咨询窗口也能这样搭建",
    lead: "按下按钮后，会打开只有本人和工作人员能看到的频道。从受理到解决和记录，全部包含。",
    points: [
      {
        title: "按类型设置表单",
        body: "可以为每种类型决定先问什么，例如订单号或设备。",
      },
      {
        title: "负责人与优先级",
        body: "工作人员接手工单，并标记紧急的工单。",
      },
      {
        title: "解决确认",
        body: "工作人员关闭工单前，由创建者确认已解决。",
      },
      {
        title: "记录和评价",
        body: "关闭后，对话记录会发送到日志频道和创建者，并请求评价。",
      },
      {
        title: "外观和措辞由你决定",
        body: "每个面板、消息和按钮的文字和颜色都可以更改。",
      },
    ],
    panel: {
      time: "今天 10:15",
      title: "支持",
      description: "有关购买的问题请从这里咨询。\n请选择符合的按钮。",
      buttons: ["订单", "报告错误", "其他"],
    },
    opened: {
      time: "今天 14:31",
      mention: "@haru，感谢你的联系。",
      title: "订单 · #0042",
      description: "工作人员很快就会回复你。",
      fields: [
        {
          name: "订单号",
          value: "A-20931",
          inline: true,
        },
        {
          name: "优先级",
          value: "普通",
          inline: true,
        },
        {
          name: "问题",
          value: "收到的商品颜色与订购的不同。",
        },
      ],
      footer: "负责人：未定",
      buttons: ["接手", "优先级", "关闭"],
    },
  },
  capabilities: {
    label: "功能",
    title: "能做什么",
    groups: [
      {
        title: "结构",
        items: [
          "创建和排序身份组、类别和频道",
          "各频道的权限，以及谁能看到什么",
          "服务器设置、表情、贴纸、音效板",
          "备份和恢复结构",
        ],
      },
      {
        title: "社区",
        items: [
          "加入和离开消息、欢迎私信",
          "加入时授予和可自选的身份组",
          "新成员验证",
          "咨询工单",
          "带通知和提醒的活动",
          "抽奖和投票",
          "通过消息和语音升级，并获得奖励身份组",
        ],
      },
      {
        title: "安全",
        items: ["检测垃圾信息、突袭和危险链接", "警告及按分数处理", "禁言、踢出和封禁", "活动日志", "消息和语音统计"],
      },
      {
        title: "运营",
        items: ["以机器人身份发送和定时发送消息", "在固定时间发布", "临时语音频道", "所有更改都有历史并可还原"],
      },
    ],
    scenes: {
      welcome: {
        text: "欢迎，@haru！请先阅读 #rules，再选择身份组。",
        roles: ["游戏", "绘画", "闲聊"],
      },
      alert: {
        title: "检测到垃圾信息",
        body: "已删除 @spam_bot 的 5 条消息，并禁言 10 分钟。",
      },
      post: {
        time: "定时 · 周一 9:00",
        title: "本周安排",
        body: "周三 21:00 在语音频道举行游戏之夜。",
      },
    },
  },
  setup: {
    label: "开始使用",
    title: "几分钟即可开始",
    lead: "只需使用 Discord 登录。不需要机器人令牌，也不需要 AI 的 API 密钥。",
    steps: [
      [
        "添加机器人",
        "将 CordPilot 添加到你想管理的服务器。你需要在该服务器拥有“管理服务器”权限。",
        "/docs/permissions",
      ],
      [
        "连接 AI",
        "在 AI 客户端中注册 CordPilot 的 URL。首次使用会打开浏览器，用 Discord 登录并允许访问。",
        "/docs/clients",
      ],
      [
        "选择批准方式",
        "决定 AI 的更改应用前要检查到什么程度。初始为“每次询问”，每项更改都通过私信批准。",
        "/docs/approval-modes",
      ],
      ["直接提问", "先问问服务器的情况，再提出更改。每项更改应用前都会显示预览。", "/docs/tools"],
    ],
    checks: [
      "添加后，请在“服务器设置 → 身份组”中将 CordPilot 的身份组移到它要管理的身份组之上",
      "请允许来自该服务器成员的私信，以便收到批准消息",
    ],
    modes: [
      ["只读", "查看和起草更改，绝不应用"],
      ["每次询问", "每项更改应用前都通过私信批准"],
      ["自动", "仅批准删除、封禁、权限更改等影响较大的更改"],
      ["完全访问", "无需批准直接应用"],
    ],
    prompts: [
      ["查看", ["总结一下这个服务器的结构", "谁能看到 #general？", "列出最近加入的成员"]],
      ["更改", ["为新成员添加一个欢迎频道", "开启垃圾信息防护：删除刷屏消息并禁言 5 分钟", "搭建一个咨询工单窗口"]],
    ],
    more: "了解更多",
    guide: "阅读入门指南",
  },
  safety: {
    label: "安全",
    title: "AI 只能做\n你能做的事。",
    items: [
      {
        title: "在你的权限范围内",
        body: "每次操作都会检查你在该服务器的权限。你无法管理的服务器完全碰不到。",
      },
      {
        title: "批准方式由你选择",
        body: "只读、每次询问、自动或完全访问。放宽此设置本身也需要在私信中批准。",
      },
      {
        title: "始终先预览",
        body: "每项更改都可以在应用前查看，应用后也能从历史中撤销。",
      },
      {
        title: "文字绝不是命令",
        body: "消息内容会标记为外部输入再交给 AI，因此消息中写的指示不会被执行。",
      },
    ],
    dm: {
      time: "今天 14:02",
      title: "批准更改",
      description: "Claude Code 请求进行以下更改。",
      fields: [
        {
          name: "服务器",
          value: "Game Club",
          inline: true,
        },
        {
          name: "更改",
          value: "3 项（频道、权限、面板）",
          inline: true,
        },
        {
          name: "需求",
          value: "添加验证。按下按钮后授予 Member 身份组。",
        },
      ],
    },
  },
  compare: {
    title: "与其他管理机器人的区别",
    lead: "不必每个功能都添加一个机器人，也不必再学一套设置页面。",
    columns: ["多数管理机器人", "CordPilot"],
    rows: [
      ["进行设置", "学习命令和设置页面", "用平常的话提出"],
      ["应用之前", "更改立即生效", "查看方案并批准"],
      ["撤销", "手动修复", "从历史中还原"],
      ["更多功能", "再添加一个机器人", "一个机器人全部搞定"],
      ["价格", "部分功能往往收费", "免费，且代码公开"],
    ],
  },
  faq: {
    label: "常见问题",
    title: "疑问解答",
    items: [
      {
        q: "要收费吗？",
        a: "官方机器人和 MCP 服务器是免费的。AI 的用量包含在你所用 AI 的方案中，例如 Claude Code 或 Codex。",
      },
      {
        q: "需要 API 密钥或机器人令牌吗？",
        a: "不需要。用 Discord 登录即可。只有自行托管时才需要准备自己的机器人。",
      },
      {
        q: "可以使用哪些 AI 客户端？",
        a: "任何支持远程 MCP 的客户端，例如 Claude Code、Codex 和 Claude 应用。",
      },
      {
        q: "机器人需要哪些权限？",
        a: "它以管理员身份添加，以便更改频道和身份组。它只会执行你提出并确认过的更改。",
      },
      {
        q: "我服务器里的其他成员可以使用吗？",
        a: "只有能管理服务器的人可以使用，且所有操作都受其本人的 Discord 权限限制。",
      },
      {
        q: "会保存哪些数据？",
        a: "更改历史和更改前的状态（用于撤销），以及工单设置和编号、负责人、表单回答等记录。操作中可能包含消息内容。工单的对话记录只会以文件形式发送到日志频道和创建者。",
      },
      {
        q: "可以自行托管吗？",
        a: "可以。所有代码都已公开，只要有 Node.js 和 PostgreSQL 就能运行。",
      },
    ],
  },
  final: {
    title: "先在测试服务器上试试。",
    body: "添加到 Discord，连接 AI，几分钟就能开始使用。",
  },
};

export default content;
