import { Check, Eye, MessageSquareLock, ShieldCheck, Sparkles, X, Zap, type LucideIcon } from "lucide-react";
import { Link } from "react-router";
import type { Mode } from "../../api";
import { ask } from "../../components/confirm";
import { useLabels } from "./Operations";

type Result = "yes" | "dm" | "no";
const ORDER: Mode[] = ["readonly", "always", "auto", "off"];
const ICONS: Record<Mode, LucideIcon> = { readonly: Eye, always: ShieldCheck, auto: Sparkles, off: Zap };
const MATRIX: Record<Mode, [Result, Result]> = {
  readonly: ["no", "no"],
  always: ["dm", "dm"],
  auto: ["yes", "dm"],
  off: ["yes", "yes"],
};
const RESULT_ICONS: Record<Result, LucideIcon> = { yes: Check, dm: MessageSquareLock, no: X };

const TEXT = {
  ja: {
    section: "AIの権限",
    lead: "Claude CodeやCodexなど、AIアプリからこのサーバーへの依頼をどこまで任せるかを決めます。ダッシュボードで自分が操作したときは、この設定に関係なく反映されます。",
    recommended: "おすすめ",
    short: {
      readonly: "調べて変更案を作るだけ",
      always: "反映の前に毎回DMで承認",
      auto: "影響の大きい変更だけDMで承認",
      off: "承認なしで反映",
    },
    when: (name: string) => `「${name}」のとき、AIは`,
    rows: ["サーバーを調べる", "変更案を作る", "ふつうの変更を反映する", "影響の大きい変更を反映する"],
    examples: ["", "", "チャンネルの作成、名前やトピックの変更など", ""],
    results: { yes: "すぐ反映", dm: "DMで承認してから", no: "できない" },
    can: "できる",
    gated: "影響の大きい変更とは",
    list: [
      "削除（チャンネル、ロール、メッセージなど）",
      "権限の変更、強い権限を持つロールの付与",
      "タイムアウト、キック、BAN、一括削除",
      "ロールの並べ替え、サーバー設定、AutoMod、オンボーディング",
      "お知らせの配信、ロックダウン、警告とメモ、参加の許可",
      "参加認証、セキュリティ、ログ、自動化の設定",
    ],
    loosen: "ゆるくする変更は、DiscordのDMで承認したときに切り替わります。",
    account: "接続中のAIアプリはアカウント設定で確認できます。",
  },
  en: {
    section: "AI permissions",
    lead: "Decide how much AI apps such as Claude Code and Codex may do on this server. Changes you make yourself in the dashboard always apply directly.",
    recommended: "Recommended",
    short: {
      readonly: "Inspect and draft only",
      always: "DM approval before every change",
      auto: "DM approval for high-impact changes",
      off: "Apply without approval",
    },
    when: (name: string) => `With “${name}”, the AI`,
    rows: ["Inspects the server", "Drafts changes", "Applies routine changes", "Applies high-impact changes"],
    examples: ["", "", "Creating channels, renaming, editing topics and similar", ""],
    results: { yes: "Right away", dm: "After DM approval", no: "Not allowed" },
    can: "Allowed",
    gated: "What counts as high-impact",
    list: [
      "Deletions (channels, roles, messages and more)",
      "Permission changes and granting powerful roles",
      "Timeouts, kicks, bans and pruning",
      "Role order, server settings, AutoMod and onboarding",
      "Announcements, lockdowns, warnings and notes, member admission",
      "Verification, security, logging and automation settings",
    ],
    loosen: "Relaxing the mode takes effect once you approve it in a Discord DM.",
    account: "See connected AI apps in your account settings.",
  },
};

function Outcome({ result, text }: { result: Result; text: string }) {
  const Icon = RESULT_ICONS[result];
  return (
    <span className="mode-result" data-result={result}>
      <Icon size={14} />
      {text}
    </span>
  );
}

export function ApprovalSettings({ mode, busy, save }: { mode: Mode; busy: boolean; save: (mode: Mode) => void }) {
  const { ja, label } = useLabels();
  const t = TEXT[ja ? "ja" : "en"];
  const pick = async (key: Mode) => {
    if (key === mode) return;
    const title = ja ? `AIの権限を「${label(key)}」に変更しますか？` : `Change AI permissions to “${label(key)}”?`;
    if (await ask({ title, action: ja ? "変更する" : "Change", danger: key === "off" })) save(key);
  };
  const [routine, impact] = MATRIX[mode];
  return (
    <section className="settings-section">
      <h2>{t.section}</h2>
      <p className="settings-lead">{t.lead}</p>
      <div role="radiogroup" aria-label={t.section} className="settings-rows">
        {ORDER.map((key) => {
          const Icon = ICONS[key];
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={mode === key}
              disabled={busy}
              className="mode-row"
              data-mode={key}
              onClick={() => pick(key)}
            >
              <Icon size={17} className="shrink-0 text-muted" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2 font-medium">
                  {label(key)}
                  {key === "always" && <span className="mode-badge">{t.recommended}</span>}
                </span>
                <span className="block text-[13px] text-muted">{t.short[key]}</span>
              </span>
              <span className="mode-radio" aria-hidden />
            </button>
          );
        })}
      </div>

      <div className="mode-summary">
        <p className="mb-2 text-[13px] font-medium">{t.when(label(mode))}</p>
        <dl>
          {t.rows.map((row, i) => (
            <div key={row}>
              <dt>
                {row}
                {t.examples[i] && <small>{t.examples[i]}</small>}
              </dt>
              <dd>
                {i < 2 ? (
                  <Outcome result="yes" text={t.can} />
                ) : (
                  <Outcome result={i === 2 ? routine : impact} text={t.results[i === 2 ? routine : impact]} />
                )}
              </dd>
            </div>
          ))}
        </dl>
        <details className="mode-details">
          <summary>{t.gated}</summary>
          <ul>
            {t.list.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </details>
      </div>
      <p className="mt-3 text-[13px] leading-6 text-muted">
        {t.loosen}{" "}
        <Link to="/dashboard/account" className="underline">
          {t.account}
        </Link>
      </p>
    </section>
  );
}
