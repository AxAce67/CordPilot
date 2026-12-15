import type { ReactNode } from "react";
import { Page, useConfig } from "../components/layout";
import { CodeBlock } from "../components/code";
import { useI18n } from "../i18n";

const groups = [
  ["サーバーの確認", "Inspect a server", "list_guilds get_server_structure inspect_permissions list_messages list_invites list_webhooks list_events list_templates list_threads"],
  ["メンバーの確認", "Inspect members", "find_members list_members list_bans get_member list_member_reviews plan_member_review"],
  ["ログ・警告・メモ", "Logs, warnings and notes", "get_staff plan_staff"],
  ["自動化・Bot設定","Automation and bot","get_automation plan_automation"],
  ["参加認証と入退室","Onboarding","get_community plan_community"],
  ["セキュリティ", "Security", "get_security plan_security"],
  ["メッセージ配信", "Messages", "plan_message list_publications stop_publication"],
  ["変更案の作成", "Prepare changes", "plan_server_changes plan_server_actions plan_member_actions plan_channel_copy"],
  ["バックアップ", "Backups", "list_backups get_backup"],
  ["チケットの設定と集計", "Configure and review tickets", "get_tickets_config plan_tickets_setup list_tickets get_ticket_stats plan_ticket_assignment"],
  ["承認モードの確認と変更", "Review and change approval mode", "get_approval_mode set_approval_mode"],
  ["適用・進捗・履歴・取り消し案", "Apply, track and prepare reverts", "apply_changes get_operation list_operations revert_operation"],
] as const;

export function Docs() {
  const config = useConfig();
  const { lang, t } = useI18n();
  const ja = lang === "ja";
  const chapters: [string, string, string, ReactNode][] = [
    ["start", "はじめに", "Getting started", <>
      <p>{ja ? "公式Botは無料です。BotトークンやAPIキーは不要です。管理権限のあるサーバーにBotを追加し、使用するクライアントのコマンドを実行してください。" : "The hosted bot is free. Add it to a server you manage and run the command for your client. No bot token or API key is required."}</p>
      {["claude mcp add --transport http", "codex mcp add"].map((cmd, i) => <div key={cmd}>
        <h3 className="mb-2 font-medium">{i ? "Codex" : "Claude Code"}</h3>
        <CodeBlock code={cmd + " cordpilot " + (i ? "--url " : "") + (config?.mcpUrl ?? location.origin + "/mcp")} copy={t("dash.copy")} copied={t("dash.copied")} />
      </div>)}
      <p>{ja ? "Discordにログインし、接続先を確認して許可します。まず「管理できるサーバーを一覧にして」と依頼し、対象を指定してください。変更案を確認後に適用します。取り消しも変更案を作成してから適用します。削除したデータなど、復元できないものがあります。" : "Sign in with Discord and authorize your client. Ask for a list of servers you manage, then choose a server. Review each plan before applying. Reverts also require a plan. Some deleted data cannot be restored."}</p>
      <a className="text-brand underline" href="/#setup">{ja ? "画面つきの導入手順" : "Step-by-step setup"}</a>
    </>],
    ["approval", "承認モード", "Approval modes", <>
      <p>{ja ? "ユーザーごと、サーバーごとに設定し、AIからの依頼に適用されます。承認待ちの操作は10分以内にDMまたは管理画面で確認してください。設定を緩める場合はDMでの承認が必須です。" : "Settings apply per user and server, to requests from AI clients. Respond in DMs or the dashboard within 10 minutes. Relaxing a mode always requires DM approval."}</p>
      <dl className="divide-y divide-border rounded-md border border-border">{[["readonly","読み取りのみ。調べて変更案を作るだけで、反映はできない","Read only. Inspect and draft changes, but never apply"],["always","毎回確認。すべての変更をDMで承認。Remote MCPの初期値","Ask every time. Approve every change by DM. Remote default"],["auto","おまかせ。メッセージ配信・削除・BAN・一部の権限変更などだけ承認","Auto. Approval only for high-impact actions such as publication, deletions, bans and certain permission changes"],["off","フルアクセス。追加承認なし。ローカル版の初期値","Full access. No additional approval. Local default"]].map(([key,j,e])=><div className="flex gap-4 px-4 py-2.5" key={key}><dt className="w-20 shrink-0 font-mono text-[13px]">{key}</dt><dd>{ja ? j : e}</dd></div>)}</dl>
    </>],
    ["messages", "メッセージ", "Messages", <><p>{ja ? "「メッセージ」で送信先を選び、本文やEmbedを作成します。メンション通知は初期状態ではオフです。変更案は操作履歴から開いて修正できます。修正すると新しい変更案ができ、元の案は残ります。" : "Choose a destination in Messages and compose text or embeds. Mentions are silent by default. Open a plan from History to revise it. Each revision creates a separate plan and leaves the original intact."}</p><p>{ja ? "予約時刻は端末の現地時間で指定します。毎日・毎週の配信は24時間・168時間間隔です。配信履歴から次回以降の配信を停止できます。セルフホストでは配信時にAPIの起動が必要です。" : "Schedule in local time. Daily and weekly schedules repeat every 24 or 168 hours. Stop future deliveries under Delivery. Self-hosted installations need the API running for delivery."}</p></>],
    ["verification", "参加認証", "Verification", <><p>{ja?"新規参加者がパネルでルールに同意すると、設定に応じて認証済みロールの付与、Web認証、手動審査のいずれかに進みます。認証ロールは自動付与・自己選択と分け、チャンネルの閲覧権限を確認してください。大量参加対策を連携するにはセキュリティで大量参加の監視を有効にします。":"New members accept the rules, then receive a role, verify online or request review. Reserve verification roles, check channel permissions and enable raid monitoring in Security to escalate verification."}</p><p>{ja?"セルフホストでWeb認証を使う場合は、公開ホスト名をCloudflare Turnstileに登録し、TURNSTILE_SITE_KEY と TURNSTILE_SECRET_KEY を設定します。PUBLIC_URL はBotとAPIで統一してください。":"For self-hosted web checks, register your host in Cloudflare Turnstile, set TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY, and use the same PUBLIC_URL for the API and bot."}</p></>],
    ["security", "セキュリティ", "Security", <><p>{ja ? "管理者が「保護ルール」で監視を有効にすると、検知履歴が残ります。「通知・除外」でスタッフ専用の通知先と対象外のIDを設定してください。ハニーポットは投稿禁止の専用チャンネルに設置します。監視後に自動対応を選ぶと、以降は検知のたびに承認なしで実行されます。" : "Administrators can enable monitoring under Rules. Set a private staff channel and exclusions under Alerts. Use a dedicated no-post channel for the honeypot. After enabling automated responses, individual actions run without further approval."}</p><p>{ja ? "危険なリンクは登録したドメインに限って判定します。ロックダウンは選択したチャンネルの @everyone に対する制限です。管理者や明示的に許可された人は投稿できます。制限の解除は同じ画面から行います。" : "Domain checks use your blocklist. Lockdown limits @everyone in selected channels. Admins and explicit allows remain. Unlock from the same screen."}</p></>],
    ["moderation", "ログ・メンバー管理", "Logs and members", <><p>{ja ? "管理者は「ログ管理」で種類別に保存日数と通知先を選べます。初期状態では記録しません。本文保存を有効にしても、Botが取得できなかった編集前・削除前の本文は表示できません。保存期限はDiscordに転送済みの投稿には適用されません。" : "Administrators can configure retention and private destinations per category. Logging is off by default. Unavailable past content cannot be recovered. Retention does not delete forwarded Discord posts."}</p><p>{ja ? "「メンバー」で警告や管理者メモを記録します。違反点数は有効な警告の合計です。「モデレーション」で点数による対応を設定できます。警告を取り消しても適用済みの制限は残ります。" : "Record warnings and private notes in Members. Active warnings contribute points. Configure thresholds in Moderation. Revoking warnings does not lift existing restrictions."}</p></>],
    ["automation", "バックアップと自動化", "Backups and automation", <><p>{ja?"管理者は構成を手動または定期保存し、対象を選んで復元できます。投稿とメンバーは含みません。日次・週次はUTCの暦日・月曜始まりで、Bot稼働中に保存します。別サーバーへのコピーではIDと個人の権限を除きます。":"Administrators can save and selectively restore structure, excluding messages and members. Daily and Monday-based weekly copies use UTC while the bot runs. Copies across servers omit IDs and member overwrites."}</p><p>{ja?"ルールは保存・承認後に自動で実行します。週次投稿は日本時間で、予定から5分以内にBotが確認した場合に送ります。キーワードにはMessage Content、参加・ロール付与にはServer MembersのIntentが必要です。手動審査には参加認証を有効にしてください。":"Rules run automatically after approval. Weekly posts use Tokyo time with a five-minute delivery window. Enable Message Content for keywords and Server Members for joins and role grants. Review requires verification."}</p><p>{ja?"一時VCは入口と同じカテゴリに作成します。入室制限は @everyone の接続を制限します。個別に許可された人や管理者は入室できます。":"Temporary rooms use the lobby category. Locking restricts @everyone connections. Explicit grants and administrators can still enter."}</p></>],
    ["tools", "MCPツール一覧", "MCP tools", <>
      {groups.map(([j, e, tools]) => <section key={j}><h3 className="mb-2 font-medium">{ja ? j : e}</h3>
        <ul className="grid gap-1 font-mono text-[13px] text-muted sm:grid-cols-2">{tools.split(" ").map(tool => <li key={tool}>{tool}</li>)}</ul></section>)}
    </>],
  ];
  return <Page><div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 lg:grid-cols-[200px_minmax(0,1fr)]">
    <nav className="docs-toc" aria-label={ja ? "目次" : "Contents"}>
      <p>{ja ? "目次" : "Contents"}</p>
      {chapters.map(([id, j, e]) => <a key={id} href={"#" + id}>{ja ? j : e}</a>)}
    </nav>
    <article className="max-w-3xl min-w-0 space-y-12">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">{ja ? "CordPilotの使い方" : "Using CordPilot"}</h1>
        <p className="mt-2 text-muted">{ja ? "接続のしかたと、各機能の動き方をまとめています。" : "How to connect, and how each feature behaves."}</p>
      </header>
      {chapters.map(([id, j, e, body]) => <section key={id} id={id} className="docs-section">
        <h2>{ja ? j : e}</h2>
        {body}
      </section>)}
    </article>
  </div></Page>;
}

const terms = [
  ["対象と費用","公式BotとRemote MCPを無料で提供します。利用するAIサービスの契約や料金は各提供者の条件に従います。セルフホスト版の運営は設置者が行います。","Scope and costs","The hosted bot and Remote MCP are free. AI client fees and terms are separate. Self-hosted instances are run by their operators."],
  ["利用条件","管理を許されたサーバーだけで使用し、Discordの利用規約、開発者ポリシー、適用法令を守ってください。スパム、嫌がらせ、権限のない情報収集、認証や利用制限の回避は禁止します。","Acceptable use","Use only on servers you are authorized to manage. Follow Discord terms, developer policies and applicable laws. Spam, harassment, unauthorized data collection and circumventing access controls are prohibited."],
  ["変更の確認","操作対象と変更案を確認し、重要な情報は別途保管してください。削除、メンバー操作などの結果は復元できない場合があります。管理者は、チケット記録の扱いを参加者に説明してください。","Review changes","Check the server and preview. Keep backups of important information. Deletions and member actions may be irreversible. Explain ticket logging to participants."],
  ["中断と終了","保守、障害、不正利用への対応でサービスを制限する場合があります。利用をやめる場合はクライアントの接続を解除し、不要なBotをサーバーから削除してください。保存済みの記録は自動では消えません。","Availability and termination","We may restrict service for maintenance, incidents or abuse. Disconnect your client and remove the bot when no longer needed. This does not automatically erase records."],
] as const;
const privacy = [
  ["バックアップと自動化","サーバー構成と個人別の権限は指定世代まで保存します。コマンドの再実行制限にはユーザーIDを最大約1日保存します。ルールやコマンドの実行記録には識別子、名前、実行日時、結果を含み、Botが稼働中に30日を過ぎた記録を削除します。キーワード判定に投稿本文を使用します。","Backups and automation","Server structure and member overwrites are retained up to your chosen copy limit. User IDs for command cooldowns are retained for about one day. Runs contain identifiers, names, timestamps and outcomes. The bot removes runs older than 30 days while online. Keyword checks process message contents."],
  ["参加認証","参加者と審査者のID、参加時刻、認証方法・結果を期限の30日後まで、人数の集計を約90日間保存します。削除はBot稼働中に行います。Web認証にはCloudflare Turnstileを使用します。","Member verification","We retain member and reviewer IDs, join time, verification method and result for 30 days after the deadline. Daily counts are kept for about 90 days. Cleanup runs while the bot is online. Web checks use Cloudflare Turnstile."],
  ["認証と権限","ログイン、本人の識別、権限の確認にDiscordのID、名前、メールアドレス、画像、参加サーバーと権限を利用します。認証用Cookie、セッション、IPアドレス、ブラウザ情報、暗号化したDiscordトークン、MCPの接続情報と同意記録を扱います。","Identity and access","We use Discord IDs, names, email, avatars, server memberships and permissions for login and access checks. We process session cookies, sessions, IP addresses, browser information, encrypted Discord tokens, MCP client details and consents."],
  ["操作とチケット","変更案、入力、変更前の状態、結果、エラーを履歴や復元のために保存します。投稿内容、添付ファイル、配信予定が含まれます。検知履歴には利用者・チャンネルのID、日時、ルール、対応結果を保存します。下書きとテンプレートはブラウザ内に保存されます。チケットの設定、作成者、フォーム回答、担当者、評価、終了理由などを保存します。会話記録は設定に応じてDiscordのログチャンネルやDMに送られます。","Operations and tickets","We retain plans, inputs, prior state, results and errors for history and reverts. These include message content, attachments and delivery schedules. Detection records include user and channel IDs, timestamps, rules and outcomes. Drafts and templates are stored in your browser. Ticket settings, openers, answers, assignees, ratings and closure reasons are stored. Transcripts may be sent to Discord log channels and DMs."],
  ["外部サービス","操作にはDiscordを利用します。許可したMCPクライアントに、要求されたツールの結果を返します。最近のメッセージなどがクライアントやそのAI提供者に渡る場合があります。共有対象と各社の保存条件を確認してください。","External services","Operations use Discord. Your authorized MCP client receives tool results, which can include recent messages. Check what your client shares with its AI provider and how they retain it."],
  ["保管と削除","ログインセッションの有効期間は更新から30日です。イベントログは設定した日数で期限切れになります。警告・スタッフメモ・操作・検知履歴とチケット記録に自動削除期限は設定されていません。ログアウトだけでは記録や連携は削除されません。DiscordやAI提供者が保管するデータは各社の手続きに従います。","Retention and deletion","Sessions expire 30 days after renewal. Event logs expire after the configured retention period. Warnings, staff notes, operation, detection and ticket records have no automatic deletion deadline. Logging out does not delete records or integrations. Discord and AI providers have their own procedures."],
] as const;

export function Legal({ policy }: { policy: "terms" | "privacy" }) {
  const ja = useI18n().lang === "ja";
  const isTerms = policy === "terms";
  return <Page><article className="mx-auto max-w-3xl space-y-8 px-5 py-14 leading-8">
    <h1 className="text-3xl font-bold">{isTerms ? (ja ? "利用規約案" : "Draft terms") : (ja ? "プライバシーポリシー案" : "Draft privacy policy")}</h1>
    <p>{ja ? "公開前の草案です。運営者、問い合わせ・削除請求窓口、施行日、保存期間は公開前に確定します。" : "Pre-release draft. Operator, contact and erasure requests, effective date and retention schedule are pending."}</p>
    {(isTerms ? terms : privacy).map(([j,b,e,d])=><section key={j}><h2 className="mb-2 text-xl font-semibold">{ja ? j : e}</h2><p>{ja ? b : d}</p></section>)}
    <a className="link" href="https://discord.com/terms">Discord Terms of Service</a>{" · "}
    <a className="link" href="https://discord.com/privacy">Discord Privacy Policy</a>
  </article></Page>;
}
