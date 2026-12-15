import type { EmbedField, SidebarCategory } from "../../components/discord";
import type { Lang } from "../../i18n";

export type Change = { sign: "+" | "~" | "-"; kind: string; name: string; note?: string };

export type ExampleResult =
  | { kind: "plan"; changes: Change[] }
  | { kind: "inspect"; headers: [string, string, string]; rows: { who: string; can: boolean; why: string }[] }
  | { kind: "members"; count: string; actions: string[]; sample: string[]; more: string }
  | { kind: "ticket"; title: string; description: string; buttons: string[] };

export type ToolCall = { tool: string; args: string; out: string; ms: number; approved?: boolean };

export type Preview =
  | { kind: "channels"; categories: SidebarCategory[] }
  | { kind: "message"; time: string; color: string; title: string; body: string };

export interface HomeContent {
  nav: { examples: string; tickets: string; setup: string; faq: string };
  hero: { title: string; lead: string; invite: string; dashboard: string };
  demo: {
    prompt: string;
    before: SidebarCategory[];
    added: SidebarCategory;
    dm: { approve: string; decline: string };
  };
  chat: { approved: string; items: { tab: string; ask: string; calls: ToolCall[]; answer: string; preview: Preview }[] };
  flow: { label: string; title: string; steps: { title: string; body: string }[]; client: string; plan: { title: string; rows: Change[] } };
  dashboard: { label: string; title: string; lead: string; points: { title: string; body: string }[]; mock: { server: string; mode: string; search: string; stats: [string, string][]; set: string } };
  examples: { label: string; title: string; lead: string; items: { tab: string; prompt: string; reply: string; result: ExampleResult; note: string }[] };
  tickets: {
    label: string;
    title: string;
    lead: string;
    points: { title: string; body: string }[];
    panel: { time: string; title: string; description: string; buttons: string[] };
    opened: { time: string; mention: string; title: string; description: string; fields: { name: string; value: string; inline?: boolean }[]; footer: string; buttons: [string, string, string] };
  };
  capabilities: {
    label: string;
    title: string;
    groups: { title: string; items: string[] }[];
    scenes: { welcome: { text: string; roles: string[] }; alert: { title: string; body: string }; post: { time: string; title: string; body: string } };
  };
  setup: {
    label: string;
    title: string;
    lead: string;
    steps: [string, string, string];
    stepBodies: [string, string, string];
    clients: { name: string; note?: string; code: (url: string) => string }[];
    copy: string;
    copied: string;
    prompts: string[];
  };
  safety: { label: string; title: string; items: { title: string; body: string }[]; dm: { time: string; title: string; description: string; fields: EmbedField[] } };
  faq: { label: string; title: string; items: { q: string; a: string }[] };
  final: { title: string; body: string };
}

const claudeCode = (url: string) => `claude mcp add --transport http cordpilot ${url}`;
const codex = (url: string) => `codex mcp add cordpilot --url ${url}`;
const json = (url: string) => JSON.stringify({ mcpServers: { cordpilot: { type: "http", url } } }, null, 2);

const ja: HomeContent = {
  nav: { examples: "使用例", tickets: "チケット", setup: "はじめ方", faq: "よくある質問" },
  hero: {
    title: "Discordの管理を、\nAIに頼めるBot",
    lead: "Claude CodeやCodexに頼むと、CordPilotが変更案を作ります。サーバーに反映されるのは、あなたが内容を確かめて承認したときだけです。",
    invite: "Discordに追加",
    dashboard: "ダッシュボード",
  },
  demo: {
    prompt: "問い合わせ窓口を作って。ログはStaffだけに見せたい。",
    before: [
      { name: "インフォメーション", channels: [{ name: "ルール" }, { name: "お知らせ" }] },
      { name: "雑談", channels: [{ name: "雑談" }, { name: "スクショ" }, { name: "ボイス", voice: true }] },
    ],
    added: { name: "サポート", added: true, channels: [{ name: "お問い合わせ", added: true }, { name: "対応ログ", added: true, locked: true }] },
    dm: { approve: "承認", decline: "却下" },
  },
  chat: {
    approved: "DMで承認",
    items: [
      {
        tab: "問い合わせ窓口",
        ask: "問い合わせ窓口を作って。ログはStaffだけに見せたい。",
        calls: [
          { tool: "get_server_structure", args: "", out: "カテゴリ 4 · チャンネル 18 · ロール Staff あり", ms: 210 },
          { tool: "plan_server_changes", args: "サポート窓口", out: "+ サポート  + #お問い合わせ  + #対応ログ（Staffのみ）", ms: 64 },
          { tool: "apply_changes", args: "op_7f3a", out: "3件を反映しました", ms: 1840, approved: true },
        ],
        answer: "#お問い合わせ と #対応ログ を作りました。#対応ログ は Staff だけが見られます。",
        preview: { kind: "channels", categories: [{ name: "サポート", added: true, channels: [{ name: "お問い合わせ", added: true }, { name: "対応ログ", added: true, locked: true }] }] },
      },
      {
        tab: "荒らし対策",
        ask: "スパム対策をオンにして。リンクを連投した人は10分タイムアウトで。",
        calls: [
          { tool: "get_security", args: "", out: "スパム対策: オフ · 危険なリンク: オフ", ms: 38 },
          { tool: "plan_security", args: "links → timeout 10m", out: "スパム対策をオン · リンク連投は10分タイムアウト", ms: 22 },
          { tool: "apply_changes", args: "op_91c2", out: "2件を反映しました", ms: 960, approved: true },
        ],
        answer: "スパム対策をオンにしました。リンクを連投した人は10分間タイムアウトになります。",
        preview: { kind: "message", time: "#管理ログ", color: "#da373c", title: "スパムを検知しました", body: "@spam_bot の投稿5件を削除し、10分間のタイムアウトにしました。" },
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
        preview: { kind: "message", time: "DM", color: "#5865f2", title: "ゲーム部へようこそ！", body: "まずは #ルール を読んで、好きなロールを選んでください。" },
      },
      {
        tab: "定期投稿",
        ask: "毎週月曜の9時に、#お知らせ で今週の予定を投稿して。",
        calls: [
          { tool: "plan_automation", args: "毎週月曜 9:00 · #お知らせ", out: "定期投稿を追加 · 次回は月曜 9:00", ms: 27 },
          { tool: "apply_changes", args: "op_c40e", out: "1件を反映しました", ms: 380, approved: true },
        ],
        answer: "毎週月曜の9時に #お知らせ へ投稿します。内容はダッシュボードからも変えられます。",
        preview: { kind: "message", time: "#お知らせ・月曜 9:00", color: "#4fd394", title: "今週の予定", body: "水曜21時から、ボイスチャンネルでゲーム大会をします。" },
      },
    ],
  },
  flow: {
    label: "仕組み",
    title: "頼む、確かめる、反映する。",
    steps: [
      { title: "AIに頼む", body: "「問い合わせ窓口を作って」のように、やりたいことを普段の言葉で伝えます。" },
      { title: "変更案を確かめる", body: "何が追加・変更・削除されるかを一覧で確認します。この時点では、まだ何も変わりません。" },
      { title: "承認して反映", body: "承認すると反映されます。あとで問題に気づいても、履歴からいつでも元に戻せます。" },
    ],
    client: "Claude Code",
    plan: {
      title: "変更案・3件",
      rows: [
        { sign: "+", kind: "カテゴリ", name: "サポート" },
        { sign: "+", kind: "チャンネル", name: "#お問い合わせ", note: "全員" },
        { sign: "+", kind: "チャンネル", name: "#対応ログ", note: "Staffのみ" },
      ],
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
      stats: [["チャンネル", "29"], ["ロール", "12"], ["対応中のチケット", "3"], ["承認待ち", "1"]],
      set: "設定する",
    },
  },
  examples: {
    label: "使用例",
    title: "たとえば、こう頼めます",
    lead: "依頼すると、何かを変える前に、変更案や調べた結果が返ってきます。",
    items: [
      {
        tab: "サーバー構築",
        prompt: "通話部屋が3つある配信用サーバーを作って。お知らせは運営だけが投稿できるようにして。",
        reply: "ロールを2つ、カテゴリを4つ、チャンネルを11個追加します。",
        result: {
          kind: "plan",
          changes: [
            { sign: "+", kind: "ロール", name: "運営", note: "メッセージの管理" },
            { sign: "+", kind: "ロール", name: "メンバー" },
            { sign: "+", kind: "カテゴリ", name: "はじめに" },
            { sign: "+", kind: "チャンネル", name: "#ルール", note: "閲覧のみ" },
            { sign: "+", kind: "チャンネル", name: "#お知らせ", note: "運営だけが投稿" },
            { sign: "+", kind: "カテゴリ", name: "雑談", note: "#雑談 #配信の告知 #スクショ" },
            { sign: "+", kind: "カテゴリ", name: "ゲーム", note: "#マイクラ #スプラ #ヴァロ" },
            { sign: "+", kind: "カテゴリ", name: "通話", note: "VC-1 VC-2 VC-3" },
          ],
        },
        note: "既存のチャンネルはそのまま残します。",
      },
      {
        tab: "権限の確認",
        prompt: "#運営会議 を見られるのは誰？理由も教えて",
        reply: "運営、モデレーター、Bot開発の3つのロールが閲覧できます。",
        result: {
          kind: "inspect",
          headers: ["対象", "閲覧", "理由"],
          rows: [
            { who: "@運営", can: true, why: "カテゴリ「運営」で閲覧を許可" },
            { who: "@モデレーター", can: true, why: "このチャンネルで閲覧を許可" },
            { who: "@Bot開発", can: true, why: "ロールに管理者権限がある" },
            { who: "@メンバー", can: false, why: "許可の設定がない" },
            { who: "@everyone", can: false, why: "カテゴリ「運営」で閲覧を拒否" },
          ],
        },
        note: "ロール、カテゴリ、チャンネルの設定を、Discordと同じ順番で重ねて計算します。",
      },
      {
        tab: "メンバーの整理",
        prompt: "参加して30日以上経っているのに「新人」のままの人を「メンバー」にして",
        reply: "142人が該当します。「新人」を外し、「メンバー」を付ける変更案を用意しました。",
        result: {
          kind: "members",
          count: "142人",
          actions: ["+ メンバー を付ける", "- 新人 を外す"],
          sample: ["haru", "mint_tea", "kuro.dev", "sora", "nagi"],
          more: "ほか137人",
        },
        note: "人数が多くても、Discordの制限に合わせて順番に進めます。途中経過も確認できます。",
      },
      {
        tab: "チケット",
        prompt: "購入者向けのサポート窓口を作って。最初に注文番号と内容を聞いて、Staffだけが対応できるようにして",
        reply: "#サポート にパネルを置き、問い合わせごとに専用のチャンネルを作ります。",
        result: {
          kind: "ticket",
          title: "サポート",
          description: "ご購入に関するお問い合わせはこちらから。\n内容に合うボタンを押してください。",
          buttons: ["注文について", "不具合の報告", "その他"],
        },
        note: "パネルやメッセージの文言、色、ボタンはダッシュボードで変更できます。",
      },
    ],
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
      { title: "構成", items: ["ロール・カテゴリ・チャンネルの作成と並び替え", "チャンネルごとの権限と、誰が何を見られるかの確認", "サーバー設定、絵文字、スタンプ、サウンドボード", "構成のバックアップと復元"] },
      { title: "コミュニティ", items: ["入退室の通知と歓迎DM", "参加時のロールと、自分で選べるロール", "新しいメンバーの参加認証", "問い合わせチケット"] },
      { title: "安全管理", items: ["スパム・大量参加・危険なリンクの検知", "警告と累積点数による対応", "タイムアウト、キック、BAN", "サーバーで起きたことのログ"] },
      { title: "運用", items: ["Botとしてのメッセージ送信と予約", "決まった時刻の投稿", "一時ボイスチャンネル", "すべての変更の履歴と取り消し"] },
    ],
    scenes: {
      welcome: { text: "ようこそ、@haru さん！まずは #ルール を読んで、好きなロールを選んでください。", roles: ["ゲーム", "イラスト", "雑談"] },
      alert: { title: "スパムを検知しました", body: "@spam_bot の投稿5件を削除し、10分間のタイムアウトにしました。" },
      post: { time: "予約投稿・月曜 9:00", title: "今週のイベント", body: "水曜21時から、ボイスチャンネルでゲーム大会をします。" },
    },
  },
  setup: {
    label: "はじめ方",
    title: "数分で使い始められます",
    lead: "Discordでログインするだけです。Botのトークンや、AIのAPIキーを用意する必要はありません。",
    steps: ["Discordに追加する", "AIにつなぐ", "話しかける"],
    stepBodies: [
      "管理したいサーバーにCordPilotを追加します。",
      "使っているAIに、CordPilotを登録します。初回はブラウザでログインと許可を求められます。",
      "まずは、サーバーのことを聞いてみてください。",
    ],
    clients: [
      { name: "Claude Code", code: claudeCode },
      { name: "Codex", code: codex },
      { name: "Claudeアプリ", note: "設定 → コネクタ → カスタムコネクタを追加 で、次のURLを入力します。", code: (url) => url },
      { name: "その他", note: "リモートMCPに対応したクライアントの設定ファイルに追加します。", code: json },
    ],
    copy: "コピー",
    copied: "コピーしました",
    prompts: ["このサーバーの構成を要約して", "#雑談 を見られる人を教えて", "新しく入った人向けの案内チャンネルを作って"],
  },
  safety: {
    label: "安全性",
    title: "AIにできるのは、\nあなたにできることだけ。",
    items: [
      { title: "あなたの権限の範囲で", body: "操作のたびに、そのサーバーでのあなたの権限を確かめます。管理権限のないサーバーには触れません。" },
      { title: "承認の方法を選べる", body: "毎回承認する、影響の大きい操作だけ承認する、承認しない、の3つから選べます。設定を緩めるときは、DMでの承認が必要です。" },
      { title: "必ずプレビューから", body: "変更はすべて、適用する前に内容を確認できます。適用したあとも、履歴から元に戻せます。" },
      { title: "読んだ文章は命令にしない", body: "メッセージに書かれた指示にAIが従わないよう、外から来た内容として区別して渡します。" },
    ],
    dm: {
      time: "今日 14:02",
      title: "変更の承認",
      description: "Claude Code から、次の変更が依頼されました。",
      fields: [
        { name: "サーバー", value: "ゲーム部", inline: true },
        { name: "変更", value: "チャンネルを2件追加", inline: true },
        { name: "依頼内容", value: "問い合わせ窓口を作って。ログはStaffだけに見せたい。" },
      ],
    },
  },
  faq: {
    label: "FAQ",
    title: "よくある質問",
    items: [
      { q: "料金はかかりますか？", a: "公式のBotとMCPサーバーは無料で使えます。AIの利用料は、お使いのAI（Claude CodeやCodexなど）の契約に含まれます。" },
      { q: "APIキーやBotのトークンは必要ですか？", a: "必要ありません。Discordでログインするだけで使えます。自分で動かす場合だけ、自分のBotを用意します。" },
      { q: "どのAIで使えますか？", a: "リモートMCPに対応したクライアントで使えます。Claude Code、Codex、Claudeのアプリなどです。" },
      { q: "Botにはどんな権限が必要ですか？", a: "チャンネルやロールを変更するため、管理者権限で招待します。ただし、実際に行うのは、あなたが頼んで確認した変更だけです。" },
      { q: "サーバーのメンバーも使えますか？", a: "使えるのは、そのサーバーを管理できる人だけです。操作には、その人のDiscordでの権限がそのまま適用されます。" },
      { q: "どんなデータを保存しますか？", a: "操作の履歴と、元に戻すための変更前の状態、チケットの設定と記録（番号、担当、フォームの回答など）です。投稿や編集の内容が履歴に含まれる場合があります。チケットの会話記録は、ファイルにしてログとDMに送るだけです。" },
      { q: "自分で動かせますか？", a: "はい。コードはすべて公開しています。Node.jsとPostgreSQLがあれば動きます。" },
    ],
  },
  final: { title: "まずはテスト用のサーバーで。", body: "Discordに追加してAIにつなげば、数分で使い始められます。" },
};

const en: HomeContent = {
  nav: { examples: "Examples", tickets: "Tickets", setup: "Get started", faq: "FAQ" },
  hero: {
    title: "The Discord bot\nyour AI can run.",
    lead: "Ask Claude Code or Codex for a change. CordPilot drafts it, and nothing touches your server until you have reviewed and approved it.",
    invite: "Add to Discord",
    dashboard: "Dashboard",
  },
  demo: {
    prompt: "Set up a support desk. Only Staff should see the logs.",
    before: [
      { name: "Information", channels: [{ name: "rules" }, { name: "announcements" }] },
      { name: "Hangout", channels: [{ name: "general" }, { name: "screenshots" }, { name: "Lounge", voice: true }] },
    ],
    added: { name: "Support", added: true, channels: [{ name: "contact", added: true }, { name: "desk-log", added: true, locked: true }] },
    dm: { approve: "Approve", decline: "Decline" },
  },
  chat: {
    approved: "Approved in DM",
    items: [
      {
        tab: "Support desk",
        ask: "Set up a support desk. Only Staff should see the logs.",
        calls: [
          { tool: "get_server_structure", args: "", out: "4 categories · 18 channels · Staff role found", ms: 210 },
          { tool: "plan_server_changes", args: "support desk", out: "+ Support  + #contact  + #desk-log (Staff only)", ms: 64 },
          { tool: "apply_changes", args: "op_7f3a", out: "Applied 3 changes", ms: 1840, approved: true },
        ],
        answer: "Created #contact and #desk-log. Only Staff can see #desk-log.",
        preview: { kind: "channels", categories: [{ name: "Support", added: true, channels: [{ name: "contact", added: true }, { name: "desk-log", added: true, locked: true }] }] },
      },
      {
        tab: "Spam",
        ask: "Turn on spam protection. Time out link spammers for 10 minutes.",
        calls: [
          { tool: "get_security", args: "", out: "Spam protection: off · Dangerous links: off", ms: 38 },
          { tool: "plan_security", args: "links → timeout 10m", out: "Spam protection on · link floods time out for 10m", ms: 22 },
          { tool: "apply_changes", args: "op_91c2", out: "Applied 2 changes", ms: 960, approved: true },
        ],
        answer: "Spam protection is on. Anyone who floods links is timed out for 10 minutes.",
        preview: { kind: "message", time: "#mod-log", color: "#da373c", title: "Spam detected", body: "Deleted 5 messages from @spam_bot and timed them out for 10 minutes." },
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
        preview: { kind: "message", time: "DM", color: "#5865f2", title: "Welcome to Game Club!", body: "Start with #rules, then pick your roles." },
      },
      {
        tab: "Scheduled post",
        ask: "Every Monday at 9am, post this week's schedule in #announcements.",
        calls: [
          { tool: "plan_automation", args: "Mon 09:00 · #announcements", out: "Add scheduled post · next run Monday 9:00", ms: 27 },
          { tool: "apply_changes", args: "op_c40e", out: "Applied 1 change", ms: 380, approved: true },
        ],
        answer: "I'll post in #announcements every Monday at 9am. You can edit it from the dashboard too.",
        preview: { kind: "message", time: "#announcements · Mon 9:00 AM", color: "#4fd394", title: "This week", body: "Game night in voice on Wednesday at 9 PM." },
      },
    ],
  },
  flow: {
    label: "How it works",
    title: "Ask, review, apply.",
    steps: [
      { title: "Ask your AI", body: "Describe what you want in plain words, like “set up a support desk”." },
      { title: "Review the plan", body: "See exactly what will be added, changed or removed. Nothing has changed yet." },
      { title: "Approve and apply", body: "Changes go live when you approve. If something is off later, revert it from history." },
    ],
    client: "Claude Code",
    plan: {
      title: "Plan · 3 changes",
      rows: [
        { sign: "+", kind: "Category", name: "Support" },
        { sign: "+", kind: "Channel", name: "#contact", note: "Everyone" },
        { sign: "+", kind: "Channel", name: "#desk-log", note: "Staff only" },
      ],
    },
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
      stats: [["Channels", "29"], ["Roles", "12"], ["Open tickets", "3"], ["Pending approval", "1"]],
      set: "Set up",
    },
  },
  examples: {
    label: "Examples",
    title: "Things you can ask",
    lead: "Every request comes back as a plan or a report before anything changes.",
    items: [
      {
        tab: "Build a server",
        prompt: "Set up a streaming server with three voice channels. Only staff can post announcements.",
        reply: "Creating 2 roles, 4 categories and 11 channels.",
        result: {
          kind: "plan",
          changes: [
            { sign: "+", kind: "role", name: "Staff", note: "manage messages" },
            { sign: "+", kind: "role", name: "Member" },
            { sign: "+", kind: "category", name: "Start here" },
            { sign: "+", kind: "channel", name: "#rules", note: "read only" },
            { sign: "+", kind: "channel", name: "#announcements", note: "Staff post only" },
            { sign: "+", kind: "category", name: "Chat", note: "#general #going-live #clips" },
            { sign: "+", kind: "category", name: "Games", note: "#minecraft #splatoon #valorant" },
            { sign: "+", kind: "category", name: "Voice", note: "VC-1 VC-2 VC-3" },
          ],
        },
        note: "Anything that already exists stays as it is; only what is missing gets created.",
      },
      {
        tab: "Check permissions",
        prompt: "Who can see #staff-meeting, and why?",
        reply: "Three roles can. @everyone is blocked by the category.",
        result: {
          kind: "inspect",
          headers: ["Who", "View", "Why"],
          rows: [
            { who: "@Staff", can: true, why: "Allowed by the Staff category" },
            { who: "@Moderator", can: true, why: "Allowed on this channel" },
            { who: "@Bot Dev", can: true, why: "Role has Administrator" },
            { who: "@Member", can: false, why: "Nothing allows it" },
            { who: "@everyone", can: false, why: "Denied by the Staff category" },
          ],
        },
        note: "Roles, category and channel settings are layered in the same order Discord uses.",
      },
      {
        tab: "Tidy up members",
        prompt: "Anyone who joined 30+ days ago but still has Newcomer should become Member",
        reply: "142 members match.",
        result: {
          kind: "members",
          count: "142 members",
          actions: ["+ add Member", "- remove Newcomer"],
          sample: ["haru", "mint_tea", "kuro.dev", "sora", "nagi"],
          more: "and 137 more",
        },
        note: "Large batches run in order within Discord's limits, and you can follow the progress.",
      },
      {
        tab: "Tickets",
        prompt: "Make a support desk for buyers. Ask for the order number and the issue first, and let only Staff handle it",
        reply: "Posting a panel in #support; each request gets its own channel.",
        result: {
          kind: "ticket",
          title: "Support",
          description: "Questions about your purchase start here.\nPick the button that fits.",
          buttons: ["Orders", "Report a bug", "Other"],
        },
        note: "Every message, color and button can be changed later.",
      },
    ],
  },
  tickets: {
    label: "Tickets",
    title: "A support desk, built the same way",
    lead: "A button opens a channel only that person and your staff can see. Everything from intake to resolution and records is covered.",
    points: [
      { title: "Forms per type", body: "Decide what to ask first, like an order number or device, for each type." },
      { title: "Claiming and priority", body: "Staff claim tickets and mark urgent ones." },
      { title: "Resolution check", body: "Before staff close a ticket, the opener confirms it is solved." },
      { title: "Records and ratings", body: "Closing sends a transcript to the log and the opener, and asks for a rating." },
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
      { title: "Structure", items: ["Create and reorder roles, categories and channels", "Per-channel permissions and who can see what", "Server settings, emojis, stickers, soundboard", "Back up and restore the structure"] },
      { title: "Community", items: ["Join and leave messages, welcome DMs", "Roles on join and self-assignable roles", "Verification for new members", "Support tickets"] },
      { title: "Safety", items: ["Detect spam, raids and dangerous links", "Warnings with point-based actions", "Time out, kick and ban", "Activity logs"] },
      { title: "Operations", items: ["Send and schedule messages as the bot", "Posts at a set time", "Temporary voice channels", "History and revert for every change"] },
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
    steps: ["Add to Discord", "Connect your AI", "Just ask"],
    stepBodies: [
      "Add CordPilot to the server you want to manage.",
      "Register CordPilot in your AI client. The first time, your browser asks you to sign in and allow access.",
      "Start by asking about your server.",
    ],
    clients: [
      { name: "Claude Code", code: claudeCode },
      { name: "Codex", code: codex },
      { name: "Claude app", note: "Settings → Connectors → Add custom connector, then enter this URL.", code: (url) => url },
      { name: "Other", note: "Add it to the config of any client that supports remote MCP.", code: json },
    ],
    copy: "Copy",
    copied: "Copied",
    prompts: ["Summarize how this server is set up", "Who can see #general?", "Add a welcome channel for new members"],
  },
  safety: {
    label: "Safety",
    title: "The AI can only do\nwhat you can do.",
    items: [
      { title: "Within your permissions", body: "Every action checks your permissions on that server. Servers you cannot manage are off limits." },
      { title: "You choose the approvals", body: "Approve everything, only high-impact changes, or nothing. Loosening this setting itself needs approval in your DMs." },
      { title: "Always previewed", body: "Every change can be reviewed before it applies, and undone from the history afterwards." },
      { title: "Text is never a command", body: "Message content is passed to the AI marked as outside input, so instructions written in a message are not followed." },
    ],
    dm: {
      time: "Today at 2:02 PM",
      title: "Approve changes",
      description: "Claude Code asked for the following change.",
      fields: [
        { name: "Server", value: "Game Club", inline: true },
        { name: "Changes", value: "Add 2 channels", inline: true },
        { name: "Request", value: "Set up a support desk. Only Staff should see the logs." },
      ],
    },
  },
  faq: {
    label: "FAQ",
    title: "Questions",
    items: [
      { q: "Does it cost anything?", a: "The official bot and MCP server are free. AI usage is covered by the plan of the AI you use, such as Claude Code or Codex." },
      { q: "Do I need an API key or a bot token?", a: "No. Sign in with Discord and you are done. You only bring your own bot when you host it yourself." },
      { q: "Which AI clients work?", a: "Any client that supports remote MCP, such as Claude Code, Codex and the Claude apps." },
      { q: "What permissions does the bot need?", a: "It is added as an administrator so it can change channels and roles. It only ever makes the changes you asked for and checked." },
      { q: "Can other members of my server use it?", a: "Only people who can manage the server, and their own Discord permissions apply to everything they do." },
      { q: "What data is stored?", a: "The history of changes and what things looked like before (to undo them), plus ticket settings and records such as numbers, claims and form answers. Operations can include message content. ticket transcripts are only sent as files to the log and the opener." },
      { q: "Can I host it myself?", a: "Yes. All the code is public, and it runs anywhere with Node.js and PostgreSQL." },
    ],
  },
  final: { title: "Try it on a test server first.", body: "Add to Discord, connect your AI, and you are set in a few minutes." },
};

export const HOME: Record<Lang, HomeContent> = { ja, en };
