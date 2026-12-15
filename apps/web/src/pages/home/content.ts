import type { EmbedField, SidebarCategory } from "../../components/discord";
import type { Lang } from "../../i18n";

export type Change = { sign: "+" | "~" | "-"; kind: string; name: string; note?: string };

export type ToolCall = { tool: string; args: string; out: string; ms: number; approved?: boolean };

export type Preview =
  | { kind: "channels"; categories: SidebarCategory[] }
  | { kind: "message"; time: string; color: string; title: string; body: string }
  | { kind: "list"; title: string; rows: { label: string; value: string; ok: boolean }[] };

export interface HomeContent {
  hero: { title: string; lead: string; invite: string; dashboard: string };
  demo: { added: SidebarCategory; dm: { approve: string; decline: string } };
  clients: string;
  chat: {
    approved: string;
    items: { tab: string; ask: string; calls: ToolCall[]; answer: string; preview: Preview }[];
  };
  flow: {
    label: string;
    title: string;
    steps: { title: string; body: string }[];
    ask: string;
    plan: { title: string; rows: Change[] };
    result: { title: string; body: string; button: string };
  };
  dashboard: {
    label: string;
    title: string;
    lead: string;
    points: { title: string; body: string }[];
    mock: { server: string; mode: string; search: string; stats: [string, string][]; set: string };
  };
  tickets: {
    label: string;
    title: string;
    lead: string;
    points: { title: string; body: string }[];
    panel: { time: string; title: string; description: string; buttons: string[] };
    opened: {
      time: string;
      mention: string;
      title: string;
      description: string;
      fields: { name: string; value: string; inline?: boolean }[];
      footer: string;
      buttons: [string, string, string];
    };
  };
  capabilities: {
    label: string;
    title: string;
    groups: { title: string; items: string[] }[];
    scenes: {
      welcome: { text: string; roles: string[] };
      alert: { title: string; body: string };
      post: { time: string; title: string; body: string };
    };
  };
  setup: {
    label: string;
    title: string;
    lead: string;
    steps: [string, string, string][];
    checks: string[];
    modes: [string, string][];
    prompts: [string, string[]][];
    more: string;
    guide: string;
  };
  safety: {
    label: string;
    title: string;
    items: { title: string; body: string }[];
    dm: { time: string; title: string; description: string; fields: EmbedField[] };
  };
  compare: { title: string; lead: string; columns: [string, string]; rows: [string, string, string][] };
  faq: { label: string; title: string; items: { q: string; a: string }[] };
  final: { title: string; body: string };
}

const ja: HomeContent = {
  hero: {
    title: "Discordの管理を、\nAIに頼めるBot",
    lead: "Claude CodeやCodexに頼むと、CordPilotが変更案を作ります。サーバーに反映されるのは、あなたが内容を確かめて承認したときだけです。",
    invite: "Discordに追加",
    dashboard: "ダッシュボード",
  },
  demo: {
    added: {
      name: "サポート",
      added: true,
      channels: [
        { name: "お問い合わせ", added: true },
        { name: "対応ログ", added: true, locked: true },
      ],
    },
    dm: { approve: "承認", decline: "却下" },
  },
  clients: "リモートMCPに対応したAIなら、いつものAIからそのまま使えます",
  chat: {
    approved: "DMで承認",
    items: [
      {
        tab: "問い合わせ窓口",
        ask: "問い合わせ窓口を作って。ログはStaffだけに見せたい。",
        calls: [
          { tool: "get_server_structure", args: "", out: "カテゴリ 4 · チャンネル 18 · ロール Staff あり", ms: 210 },
          {
            tool: "plan_server_changes",
            args: "サポート窓口",
            out: "+ サポート  + #お問い合わせ  + #対応ログ（Staffのみ）",
            ms: 64,
          },
          { tool: "apply_changes", args: "op_7f3a", out: "3件を反映しました", ms: 1840, approved: true },
        ],
        answer: "#お問い合わせ と #対応ログ を作りました。#対応ログ は Staff だけが見られます。",
        preview: {
          kind: "channels",
          categories: [
            {
              name: "サポート",
              added: true,
              channels: [
                { name: "お問い合わせ", added: true },
                { name: "対応ログ", added: true, locked: true },
              ],
            },
          ],
        },
      },
      {
        tab: "権限の確認",
        ask: "#運営 を見られる人を教えて。",
        calls: [
          {
            tool: "inspect_permissions",
            args: "#運営",
            out: "閲覧できる: 運営, Admin · できない: @everyone, メンバー",
            ms: 86,
          },
        ],
        answer: "#運営 を見られるのは、運営 と Admin のロールだけです。変更はしていません。",
        preview: {
          kind: "list",
          title: "#運営 を見られる人",
          rows: [
            { label: "運営", value: "ロールで許可", ok: true },
            { label: "Admin", value: "管理者", ok: true },
            { label: "メンバー", value: "許可なし", ok: false },
            { label: "@everyone", value: "閲覧を拒否", ok: false },
          ],
        },
      },
      {
        tab: "荒らし対策",
        ask: "スパム対策をオンにして。リンクを連投した人は10分タイムアウトで。",
        calls: [
          { tool: "get_security", args: "", out: "スパム対策: オフ · 危険なリンク: オフ", ms: 38 },
          {
            tool: "plan_security",
            args: "links → timeout 10m",
            out: "スパム対策をオン · リンク連投は10分タイムアウト",
            ms: 22,
          },
          { tool: "apply_changes", args: "op_91c2", out: "2件を反映しました", ms: 960, approved: true },
        ],
        answer: "スパム対策をオンにしました。リンクを連投した人は10分間タイムアウトになります。",
        preview: {
          kind: "message",
          time: "#管理ログ",
          color: "#da373c",
          title: "スパムを検知しました",
          body: "@spam_bot の投稿5件を削除し、10分間のタイムアウトにしました。",
        },
      },
      {
        tab: "メンバーの整理",
        ask: "30日以上発言していない人から、アクティブロールを外して。",
        calls: [
          { tool: "find_members", args: "role=アクティブ · 30日発言なし", out: "該当 37人", ms: 640 },
          { tool: "plan_member_actions", args: "−アクティブ × 37", out: "37人からロールを外す案", ms: 41 },
          { tool: "apply_changes", args: "op_5d19", out: "37人を更新しました", ms: 2310, approved: true },
        ],
        answer: "37人からアクティブロールを外しました。履歴からいつでも元に戻せます。",
        preview: {
          kind: "list",
          title: "アクティブロールを外した人",
          rows: [
            { label: "haru", value: "最後の発言 42日前", ok: false },
            { label: "mio", value: "最後の発言 35日前", ok: false },
            { label: "kei", value: "最後の発言 31日前", ok: false },
            { label: "ほか34人", value: "", ok: false },
          ],
        },
      },
      {
        tab: "歓迎メッセージ",
        ask: "新しく入った人に、#ルール を案内するDMを送るようにして。",
        calls: [
          { tool: "get_community", args: "", out: "入退室通知: オフ · 歓迎DM: オフ", ms: 31 },
          { tool: "plan_community", args: "welcome dm", out: "歓迎DMをオン · #ルール への案内付き", ms: 19 },
          { tool: "apply_changes", args: "op_2b8d", out: "1件を反映しました", ms: 420, approved: true },
        ],
        answer: "参加した人に、#ルール を案内するDMが届くようにしました。",
        preview: {
          kind: "message",
          time: "DM",
          color: "#5865f2",
          title: "ゲーム部へようこそ！",
          body: "まずは #ルール を読んで、好きなロールを選んでください。",
        },
      },
    ],
  },
  flow: {
    label: "仕組み",
    title: "頼む、確かめる、反映する。",
    steps: [
      { title: "AIに頼む", body: "「参加認証を入れて」のように、やりたいことを普段の言葉で伝えます。" },
      {
        title: "変更案を確かめる",
        body: "何が追加・変更・削除されるかを一覧で確認します。この時点では、まだ何も変わりません。",
      },
      { title: "承認して反映", body: "承認すると反映されます。あとで問題に気づいても、履歴からいつでも元に戻せます。" },
    ],
    ask: "参加認証を入れて。ボタンを押したらメンバーロールを付けて。",
    plan: {
      title: "変更案・3件",
      rows: [
        { sign: "+", kind: "チャンネル", name: "#認証" },
        { sign: "~", kind: "権限", name: "@everyone", note: "#認証 だけ" },
        { sign: "+", kind: "パネル", name: "認証ボタン", note: "メンバー付与" },
      ],
    },
    result: {
      title: "ゲーム部へようこそ",
      body: "下のボタンを押すと、すべてのチャンネルが見えるようになります。",
      button: "認証する",
    },
  },
  dashboard: {
    label: "ダッシュボード",
    title: "AIを使わない日も、\n画面から管理できます。",
    lead: "ブラウザのダッシュボードから、同じ機能を設定できます。保存する前に変更案を確認するので、AI経由と同じように安全です。",
    points: [
      { title: "はじめの設定", body: "おすすめの順番で、スパム対策やログ、バックアップを設定できます。" },
      { title: "メンバーの対応", body: "名前で検索して、警告やタイムアウト、記録の確認ができます。" },
      { title: "変更の履歴", body: "誰がいつ何を変えたかが残り、ボタン一つで元に戻せます。" },
    ],
    mock: {
      server: "ゲーム部",
      mode: "承認モード: 影響の大きい操作のみ",
      search: "機能・チャンネルを検索",
      stats: [
        ["チャンネル", "29"],
        ["ロール", "12"],
        ["対応中のチケット", "3"],
        ["承認待ち", "1"],
      ],
      set: "設定する",
    },
  },
  tickets: {
    label: "チケット",
    title: "問い合わせごとに専用チャンネルを作成",
    lead: "受付ボタンを押すと、本人とスタッフだけが参加できるチャンネルが開きます。",
    points: [
      { title: "種類ごとのフォーム", body: "注文番号やお使いの端末など、最初に聞くことを種類ごとに決められます。" },
      { title: "担当と優先度", body: "スタッフが担当を名乗り、急ぎのものには優先度を付けられます。" },
      { title: "解決の確認", body: "スタッフが閉じる前に、作成した人に解決したかを確かめます。" },
      { title: "記録と評価", body: "閉じると会話記録をログとDMに送り、対応の評価をもらえます。" },
      { title: "見た目は自由に", body: "パネル、メッセージ、ボタンの文言と色はすべて変えられます。" },
    ],
    panel: {
      time: "今日 10:15",
      title: "サポート",
      description: "ご購入に関するお問い合わせはこちらから。\n内容に合うボタンを押してください。",
      buttons: ["注文について", "不具合の報告", "その他"],
    },
    opened: {
      time: "今日 14:31",
      mention: "@haru さん、お問い合わせありがとうございます。",
      title: "注文について ・ #0042",
      description: "担当者が確認するまで、少しお待ちください。",
      fields: [
        { name: "注文番号", value: "A-20931", inline: true },
        { name: "優先度", value: "通常", inline: true },
        { name: "内容", value: "届いた商品の色が、注文したものと違いました。" },
      ],
      footer: "担当: 未定",
      buttons: ["担当する", "優先度", "閉じる"],
    },
  },
  capabilities: {
    label: "機能",
    title: "できること",
    groups: [
      {
        title: "構成",
        items: [
          "ロール・カテゴリ・チャンネルの作成と並び替え",
          "チャンネルごとの権限と、誰が何を見られるかの確認",
          "サーバー設定、絵文字、スタンプ、サウンドボード",
          "構成のバックアップと復元",
        ],
      },
      {
        title: "コミュニティ",
        items: [
          "入退室の通知と歓迎DM",
          "参加時のロールと、自分で選べるロール",
          "新しいメンバーの参加認証",
          "問い合わせチケット",
          "イベントの作成と告知・リマインド",
        ],
      },
      {
        title: "安全管理",
        items: [
          "スパム・大量参加・危険なリンクの検知",
          "警告と累積点数による対応",
          "タイムアウト、キック、BAN",
          "サーバーで起きたことのログ",
          "発言数や通話時間の統計",
        ],
      },
      {
        title: "運用",
        items: [
          "Botとしてのメッセージ送信と予約",
          "決まった時刻の投稿",
          "一時ボイスチャンネル",
          "すべての変更の履歴と取り消し",
        ],
      },
    ],
    scenes: {
      welcome: {
        text: "ようこそ、@haru さん！まずは #ルール を読んで、好きなロールを選んでください。",
        roles: ["ゲーム", "イラスト", "雑談"],
      },
      alert: { title: "スパムを検知しました", body: "@spam_bot の投稿5件を削除し、10分間のタイムアウトにしました。" },
      post: {
        time: "予約投稿・月曜 9:00",
        title: "今週のイベント",
        body: "水曜21時から、ボイスチャンネルでゲーム大会をします。",
      },
    },
  },
  setup: {
    label: "はじめ方",
    title: "数分で使い始められます",
    lead: "Discordでログインするだけです。Botのトークンや、AIのAPIキーを用意する必要はありません。",
    steps: [
      [
        "Botを追加する",
        "管理したいサーバーにCordPilotを追加します。あなたがそのサーバーで「サーバー管理」権限を持っている必要があります。",
        "/docs/permissions",
      ],
      [
        "AIにつなぐ",
        "使っているAIに、CordPilotのURLを登録します。初回はブラウザが開き、Discordでのログインと、AIへのアクセスの許可を求められます。",
        "/docs/clients",
      ],
      [
        "承認の方法を選ぶ",
        "AIからの変更を、どこまで確認してから反映するかを選びます。最初は「毎回確認」で、変更のたびにDMで承認します。",
        "/docs/approval-modes",
      ],
      [
        "話しかける",
        "まずはサーバーのことを聞いてみてください。慣れたら、変更を頼みます。変更はプレビューを確かめてから反映されます。",
        "/docs/tools",
      ],
    ],
    checks: [
      "追加したら「サーバー設定 → ロール」で、CordPilotのロールを管理したいロールより上に移動します",
      "承認のDMを受け取れるよう、そのサーバーのメンバーからのDMを許可しておきます",
    ],
    modes: [
      ["読み取りのみ", "調べて変更案を作るだけ。反映はしない"],
      ["毎回確認", "すべての変更をDMで承認してから反映"],
      ["おまかせ", "削除・BAN・権限の変更など、影響の大きい変更だけ承認"],
      ["フルアクセス", "承認なしで反映"],
    ],
    prompts: [
      ["調べる", ["このサーバーの構成を要約して", "#雑談 を見られる人を教えて", "最近入った人を一覧にして"]],
      [
        "変える",
        [
          "新しく入った人向けの案内チャンネルを作って",
          "スパム対策を入れて。連投は削除して5分タイムアウト",
          "問い合わせ用のチケットを作って",
        ],
      ],
    ],
    more: "詳しく",
    guide: "はじめ方のガイドを読む",
  },
  safety: {
    label: "安全性",
    title: "AIにできるのは、\nあなたにできることだけ。",
    items: [
      {
        title: "あなたの権限の範囲で",
        body: "操作のたびに、そのサーバーでのあなたの権限を確かめます。管理権限のないサーバーには触れません。",
      },
      {
        title: "承認の方法を選べる",
        body: "読み取りのみ・毎回確認・おまかせ・フルアクセスの4段階から選べます。設定を緩めるときは、DMでの承認が必要です。",
      },
      {
        title: "必ずプレビューから",
        body: "変更はすべて、適用する前に内容を確認できます。適用したあとも、履歴から元に戻せます。",
      },
      {
        title: "読んだ文章は命令にしない",
        body: "メッセージに書かれた指示にAIが従わないよう、外から来た内容として区別して渡します。",
      },
    ],
    dm: {
      time: "今日 14:02",
      title: "変更の承認",
      description: "Claude Code から、次の変更が依頼されました。",
      fields: [
        { name: "サーバー", value: "ゲーム部", inline: true },
        { name: "変更", value: "3件（チャンネル・権限・パネル）", inline: true },
        { name: "依頼内容", value: "参加認証を入れて。ボタンを押したらメンバーロールを付けて。" },
      ],
    },
  },
  compare: {
    title: "ほかの管理Botとの違い",
    lead: "機能を足すたびにBotを増やしたり、設定画面を覚えたりする必要はありません。",
    columns: ["多くの管理Bot", "CordPilot"],
    rows: [
      ["設定のしかた", "コマンドや設定画面を覚える", "普段の言葉で頼む"],
      ["反映する前に", "そのまま反映される", "変更案を確かめて承認する"],
      ["元に戻すとき", "手作業で直す", "履歴からまとめて取り消す"],
      ["機能ごとに", "別のBotを追加する", "ひとつのBotで完結"],
      ["料金", "一部の機能は有料のことが多い", "すべて無料・コードも公開"],
    ],
  },
  faq: {
    label: "FAQ",
    title: "よくある質問",
    items: [
      {
        q: "料金はかかりますか？",
        a: "公式のBotとMCPサーバーは無料で使えます。AIの利用料は、お使いのAI（Claude CodeやCodexなど）の契約に含まれます。",
      },
      {
        q: "APIキーやBotのトークンは必要ですか？",
        a: "必要ありません。Discordでログインするだけで使えます。自分で動かす場合だけ、自分のBotを用意します。",
      },
      {
        q: "どのAIで使えますか？",
        a: "リモートMCPに対応したクライアントで使えます。Claude Code、Codex、Claudeのアプリなどです。",
      },
      {
        q: "Botにはどんな権限が必要ですか？",
        a: "チャンネルやロールを変更するため、管理者権限で招待します。ただし、実際に行うのは、あなたが頼んで確認した変更だけです。",
      },
      {
        q: "サーバーのメンバーも使えますか？",
        a: "使えるのは、そのサーバーを管理できる人だけです。操作には、その人のDiscordでの権限がそのまま適用されます。",
      },
      {
        q: "どんなデータを保存しますか？",
        a: "操作の履歴と、元に戻すための変更前の状態、チケットの設定と記録（番号、担当、フォームの回答など）です。投稿や編集の内容が履歴に含まれる場合があります。チケットの会話記録は、ファイルにしてログとDMに送るだけです。",
      },
      { q: "自分で動かせますか？", a: "はい。コードはすべて公開しています。Node.jsとPostgreSQLがあれば動きます。" },
    ],
  },
  final: { title: "まずはテスト用のサーバーで。", body: "Discordに追加してAIにつなげば、数分で使い始められます。" },
};

const en: HomeContent = {
  hero: {
    title: "The Discord bot\nyour AI can run.",
    lead: "Ask Claude Code or Codex for a change. CordPilot drafts it, and nothing touches your server until you have reviewed and approved it.",
    invite: "Add to Discord",
    dashboard: "Dashboard",
  },
  demo: {
    added: {
      name: "Support",
      added: true,
      channels: [
        { name: "contact", added: true },
        { name: "desk-log", added: true, locked: true },
      ],
    },
    dm: { approve: "Approve", decline: "Decline" },
  },
  clients: "Works from any AI that supports remote MCP",
  chat: {
    approved: "Approved in DM",
    items: [
      {
        tab: "Support desk",
        ask: "Set up a support desk. Only Staff should see the logs.",
        calls: [
          { tool: "get_server_structure", args: "", out: "4 categories · 18 channels · Staff role found", ms: 210 },
          {
            tool: "plan_server_changes",
            args: "support desk",
            out: "+ Support  + #contact  + #desk-log (Staff only)",
            ms: 64,
          },
          { tool: "apply_changes", args: "op_7f3a", out: "Applied 3 changes", ms: 1840, approved: true },
        ],
        answer: "Created #contact and #desk-log. Only Staff can see #desk-log.",
        preview: {
          kind: "channels",
          categories: [
            {
              name: "Support",
              added: true,
              channels: [
                { name: "contact", added: true },
                { name: "desk-log", added: true, locked: true },
              ],
            },
          ],
        },
      },
      {
        tab: "Permissions",
        ask: "Who can see #staff?",
        calls: [
          {
            tool: "inspect_permissions",
            args: "#staff",
            out: "Can view: Staff, Admin · Cannot: @everyone, Member",
            ms: 86,
          },
        ],
        answer: "Only the Staff and Admin roles can see #staff. Nothing was changed.",
        preview: {
          kind: "list",
          title: "Who can see #staff",
          rows: [
            { label: "Staff", value: "Allowed by role", ok: true },
            { label: "Admin", value: "Administrator", ok: true },
            { label: "Member", value: "Not allowed", ok: false },
            { label: "@everyone", value: "View denied", ok: false },
          ],
        },
      },
      {
        tab: "Spam",
        ask: "Turn on spam protection. Time out link spammers for 10 minutes.",
        calls: [
          { tool: "get_security", args: "", out: "Spam protection: off · Dangerous links: off", ms: 38 },
          {
            tool: "plan_security",
            args: "links → timeout 10m",
            out: "Spam protection on · link floods time out for 10m",
            ms: 22,
          },
          { tool: "apply_changes", args: "op_91c2", out: "Applied 2 changes", ms: 960, approved: true },
        ],
        answer: "Spam protection is on. Anyone who floods links is timed out for 10 minutes.",
        preview: {
          kind: "message",
          time: "#mod-log",
          color: "#da373c",
          title: "Spam detected",
          body: "Deleted 5 messages from @spam_bot and timed them out for 10 minutes.",
        },
      },
      {
        tab: "Tidy members",
        ask: "Remove the Active role from anyone who hasn't spoken in 30 days.",
        calls: [
          { tool: "find_members", args: "role=Active · quiet 30d", out: "37 members match", ms: 640 },
          { tool: "plan_member_actions", args: "−Active × 37", out: "Remove the role from 37 members", ms: 41 },
          { tool: "apply_changes", args: "op_5d19", out: "Updated 37 members", ms: 2310, approved: true },
        ],
        answer: "Removed the Active role from 37 members. You can undo it from the history anytime.",
        preview: {
          kind: "list",
          title: "Active role removed",
          rows: [
            { label: "haru", value: "Last spoke 42 days ago", ok: false },
            { label: "mio", value: "Last spoke 35 days ago", ok: false },
            { label: "kei", value: "Last spoke 31 days ago", ok: false },
            { label: "34 more", value: "", ok: false },
          ],
        },
      },
      {
        tab: "Welcome",
        ask: "DM new members a pointer to #rules when they join.",
        calls: [
          { tool: "get_community", args: "", out: "Join messages: off · Welcome DM: off", ms: 31 },
          { tool: "plan_community", args: "welcome dm", out: "Welcome DM on · links to #rules", ms: 19 },
          { tool: "apply_changes", args: "op_2b8d", out: "Applied 1 change", ms: 420, approved: true },
        ],
        answer: "New members now get a DM pointing them to #rules.",
        preview: {
          kind: "message",
          time: "DM",
          color: "#5865f2",
          title: "Welcome to Game Club!",
          body: "Start with #rules, then pick your roles.",
        },
      },
    ],
  },
  flow: {
    label: "How it works",
    title: "Ask, review, apply.",
    steps: [
      { title: "Ask your AI", body: "Describe what you want in plain words, like “add verification”." },
      {
        title: "Review the plan",
        body: "See exactly what will be added, changed or removed. Nothing has changed yet.",
      },
      {
        title: "Approve and apply",
        body: "Changes go live when you approve. If something is off later, revert it from history.",
      },
    ],
    ask: "Add verification. Give the Member role when they press a button.",
    plan: {
      title: "Plan · 3 changes",
      rows: [
        { sign: "+", kind: "Channel", name: "#verify" },
        { sign: "~", kind: "Permission", name: "@everyone", note: "#verify only" },
        { sign: "+", kind: "Panel", name: "Verify button", note: "gives Member" },
      ],
    },
    result: { title: "Welcome to Game Club", body: "Press the button below to see every channel.", button: "Verify" },
  },
  dashboard: {
    label: "Dashboard",
    title: "No AI today?\nUse the dashboard.",
    lead: "Every feature can also be set up in the browser. Changes are previewed before they are saved, just like through your AI.",
    points: [
      { title: "Getting started", body: "Turn on spam protection, logs and backups in a recommended order." },
      { title: "Member actions", body: "Search members by name, then warn, time out or review their history." },
      { title: "Change history", body: "See who changed what and when, and undo it with one click." },
    ],
    mock: {
      server: "Game Club",
      mode: "Approval mode: High-impact actions only",
      search: "Search tools or channels",
      stats: [
        ["Channels", "29"],
        ["Roles", "12"],
        ["Open tickets", "3"],
        ["Pending approval", "1"],
      ],
      set: "Set up",
    },
  },
  tickets: {
    label: "Tickets",
    title: "A support desk, built the same way",
    lead: "A button opens a channel only that person and your staff can see. Everything from intake to resolution and records is covered.",
    points: [
      { title: "Forms per type", body: "Decide what to ask first, like an order number or device, for each type." },
      { title: "Claiming and priority", body: "Staff claim tickets and mark urgent ones." },
      { title: "Resolution check", body: "Before staff close a ticket, the opener confirms it is solved." },
      {
        title: "Records and ratings",
        body: "Closing sends a transcript to the log and the opener, and asks for a rating.",
      },
      { title: "Your look, your words", body: "Every panel, message and button can be reworded and recolored." },
    ],
    panel: {
      time: "Today at 10:15 AM",
      title: "Support",
      description: "Questions about your purchase start here.\nPick the button that fits.",
      buttons: ["Orders", "Report a bug", "Other"],
    },
    opened: {
      time: "Today at 2:31 PM",
      mention: "@haru, thanks for reaching out.",
      title: "Orders · #0042",
      description: "Someone from the team will be with you shortly.",
      fields: [
        { name: "Order number", value: "A-20931", inline: true },
        { name: "Priority", value: "Normal", inline: true },
        { name: "Issue", value: "The item arrived in a different color than I ordered." },
      ],
      footer: "Claimed by: nobody yet",
      buttons: ["Claim", "Priority", "Close"],
    },
  },
  capabilities: {
    label: "Features",
    title: "What it does",
    groups: [
      {
        title: "Structure",
        items: [
          "Create and reorder roles, categories and channels",
          "Per-channel permissions and who can see what",
          "Server settings, emojis, stickers, soundboard",
          "Back up and restore the structure",
        ],
      },
      {
        title: "Community",
        items: [
          "Join and leave messages, welcome DMs",
          "Roles on join and self-assignable roles",
          "Verification for new members",
          "Support tickets",
          "Events with announcements and reminders",
        ],
      },
      {
        title: "Safety",
        items: [
          "Detect spam, raids and dangerous links",
          "Warnings with point-based actions",
          "Time out, kick and ban",
          "Activity logs",
          "Message and voice stats",
        ],
      },
      {
        title: "Operations",
        items: [
          "Send and schedule messages as the bot",
          "Posts at a set time",
          "Temporary voice channels",
          "History and revert for every change",
        ],
      },
    ],
    scenes: {
      welcome: { text: "Welcome, @haru! Read #rules first, then pick your roles.", roles: ["Gaming", "Art", "Chat"] },
      alert: { title: "Spam detected", body: "Deleted 5 messages from @spam_bot and timed them out for 10 minutes." },
      post: { time: "Scheduled · Mon 9:00 AM", title: "This week", body: "Game night in voice on Wednesday at 9 PM." },
    },
  },
  setup: {
    label: "Get started",
    title: "Up and running in minutes",
    lead: "You only sign in with Discord. No bot token, no AI API key.",
    steps: [
      [
        "Add the bot",
        "Add CordPilot to the server you want to manage. You need the Manage Server permission there.",
        "/docs/permissions",
      ],
      [
        "Connect your AI",
        "Register CordPilot's URL in your AI client. The first time, a browser opens to sign in with Discord and allow access.",
        "/docs/clients",
      ],
      [
        "Choose how to approve",
        "Decide how much you check before AI changes apply. You start with Ask every time and approve each change by DM.",
        "/docs/approval-modes",
      ],
      [
        "Just ask",
        "Start by asking about your server, then ask for changes. Every change shows a preview before it applies.",
        "/docs/tools",
      ],
    ],
    checks: [
      "After adding it, move CordPilot's role above the roles it should manage in Server Settings → Roles",
      "Allow DMs from members of that server so approval messages reach you",
    ],
    modes: [
      ["Read only", "Inspect and draft changes, never apply"],
      ["Ask every time", "Approve every change by DM before it applies"],
      ["Auto", "Approve only high-impact changes such as deletions, bans and permission changes"],
      ["Full access", "Apply without approval"],
    ],
    prompts: [
      ["Inspect", ["Summarize how this server is set up", "Who can see #general?", "List members who joined recently"]],
      [
        "Change",
        [
          "Add a welcome channel for new members",
          "Turn on spam protection: delete floods and time out for 5 minutes",
          "Set up a support ticket desk",
        ],
      ],
    ],
    more: "Learn more",
    guide: "Read the getting started guide",
  },
  safety: {
    label: "Safety",
    title: "The AI can only do\nwhat you can do.",
    items: [
      {
        title: "Within your permissions",
        body: "Every action checks your permissions on that server. Servers you cannot manage are off limits.",
      },
      {
        title: "You choose the approvals",
        body: "Read only, Ask every time, Auto or Full access. Loosening this setting itself needs approval in your DMs.",
      },
      {
        title: "Always previewed",
        body: "Every change can be reviewed before it applies, and undone from the history afterwards.",
      },
      {
        title: "Text is never a command",
        body: "Message content is passed to the AI marked as outside input, so instructions written in a message are not followed.",
      },
    ],
    dm: {
      time: "Today at 2:02 PM",
      title: "Approve changes",
      description: "Claude Code asked for the following change.",
      fields: [
        { name: "Server", value: "Game Club", inline: true },
        { name: "Changes", value: "3 (channel, permission, panel)", inline: true },
        { name: "Request", value: "Add verification. Give the Member role when they press a button." },
      ],
    },
  },
  compare: {
    title: "How it differs from other admin bots",
    lead: "No more adding a bot for every feature or learning another settings page.",
    columns: ["Most admin bots", "CordPilot"],
    rows: [
      ["Setting things up", "Learn commands and settings pages", "Ask in plain words"],
      ["Before it applies", "Changes apply right away", "Review the plan and approve"],
      ["Undoing", "Fix it by hand", "Revert from the history"],
      ["More features", "Add another bot", "One bot does it all"],
      ["Price", "Often paid for some features", "Free, and the code is open"],
    ],
  },
  faq: {
    label: "FAQ",
    title: "Questions",
    items: [
      {
        q: "Does it cost anything?",
        a: "The official bot and MCP server are free. AI usage is covered by the plan of the AI you use, such as Claude Code or Codex.",
      },
      {
        q: "Do I need an API key or a bot token?",
        a: "No. Sign in with Discord and you are done. You only bring your own bot when you host it yourself.",
      },
      {
        q: "Which AI clients work?",
        a: "Any client that supports remote MCP, such as Claude Code, Codex and the Claude apps.",
      },
      {
        q: "What permissions does the bot need?",
        a: "It is added as an administrator so it can change channels and roles. It only ever makes the changes you asked for and checked.",
      },
      {
        q: "Can other members of my server use it?",
        a: "Only people who can manage the server, and their own Discord permissions apply to everything they do.",
      },
      {
        q: "What data is stored?",
        a: "The history of changes and what things looked like before (to undo them), plus ticket settings and records such as numbers, claims and form answers. Operations can include message content. ticket transcripts are only sent as files to the log and the opener.",
      },
      {
        q: "Can I host it myself?",
        a: "Yes. All the code is public, and it runs anywhere with Node.js and PostgreSQL.",
      },
    ],
  },
  final: {
    title: "Try it on a test server first.",
    body: "Add to Discord, connect your AI, and you are set in a few minutes.",
  },
};

export const HOME: Record<Lang, HomeContent> = { ja, en };
