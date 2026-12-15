import { Eye, ShieldCheck, Sparkles, Zap, type LucideIcon } from "lucide-react";
import type { Mode } from "../../api";
import { ask } from "../../components/confirm";
import { useLabels } from "./Operations";

const ORDER: Mode[] = ["readonly", "always", "auto", "off"];
const ICONS: Record<Mode, LucideIcon> = { readonly: Eye, always: ShieldCheck, auto: Sparkles, off: Zap };

const TEXT = {
  ja: {
    lead: "Claude CodeやCodexなど、AIからの依頼をどこまで任せるかを決めます。ダッシュボードで自分が操作したときは、この設定に関係なく反映されます。",
    loosen: "ゆるくする変更は、DiscordのDMで承認したときに切り替わります。",
    recommended: "おすすめ",
    apply: "反映",
    modes: {
      readonly: ["AIはサーバーを調べて変更案を作るだけで、反映はできません。", "できない"],
      always: ["AIの変更は、反映する前に毎回DiscordのDMで承認します。", "毎回DMで承認"],
      auto: ["チャンネルの作成や名前の変更などはすぐ反映し、影響の大きい操作だけDMで承認します。", "一部だけDMで承認"],
      off: ["AIの変更を承認なしで反映します。AIに渡す内容を自分で管理できるときだけ使ってください。", "承認なし"],
    },
    gated: "DMで承認する操作",
    list: [
      "削除（チャンネル、ロール、メッセージなど）",
      "権限の変更、強い権限を持つロールの付与",
      "タイムアウト、キック、BAN、一括削除",
      "ロールの並べ替え、サーバー設定、AutoMod、オンボーディング",
      "お知らせの配信、ロックダウン、警告とメモ、参加の許可",
      "参加認証、セキュリティ、ログ、自動化の設定",
    ],
  },
  en: {
    lead: "Decide how much to hand over to AI clients such as Claude Code and Codex. Changes you make yourself in the dashboard always apply directly.",
    loosen: "Relaxing the mode takes effect once you approve it in a Discord DM.",
    recommended: "Recommended",
    apply: "Apply",
    modes: {
      readonly: ["The AI can inspect the server and draft changes, but cannot apply them.", "Not allowed"],
      always: ["Every change from the AI is approved in a Discord DM before it runs.", "DM approval every time"],
      auto: ["Routine changes such as creating or renaming channels apply right away; high-impact ones need DM approval.", "DM approval for some"],
      off: ["Changes from the AI apply without approval. Use it only when you control what the AI is given.", "No approval"],
    },
    gated: "Changes that need DM approval",
    list: [
      "Deletions (channels, roles, messages and more)",
      "Permission changes and granting powerful roles",
      "Timeouts, kicks, bans and pruning",
      "Role order, server settings, AutoMod and onboarding",
      "Announcements, lockdowns, warnings and notes, member admission",
      "Verification, security, logging and automation settings",
    ],
  },
};

export function ApprovalSettings({ mode, busy, save }: { mode: Mode; busy: boolean; save: (mode: Mode) => void }) {
  const { ja, label } = useLabels();
  const t = TEXT[ja ? "ja" : "en"];
  const pick = async (key: Mode) => {
    const title = ja ? `承認モードを「${label(key)}」に変更しますか？` : `Change approval mode to “${label(key)}”?`;
    if (await ask({ title, action: ja ? "変更する" : "Change" })) save(key);
  };
  return (
    <section className="max-w-2xl">
      <h2 className="text-lg font-semibold">{label("approval_mode")}</h2>
      <p className="mt-2 mb-6 text-sm leading-6 text-muted">{t.lead}</p>
      <div role="radiogroup" aria-label={label("approval_mode")} className="grid gap-2">
        {ORDER.map((key) => {
          const Icon = ICONS[key];
          const [about, apply] = t.modes[key];
          return (
            <div key={key} className="mode-option" data-mode={key} data-checked={mode === key || undefined}>
              <button type="button" role="radio" aria-checked={mode === key} disabled={busy} onClick={() => mode !== key && pick(key)}>
                <span className="mode-icon">
                  <Icon size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-medium">
                    {label(key)}
                    {key === "always" && <span className="mode-badge">{t.recommended}</span>}
                  </span>
                  <small className="mt-1 block text-sm leading-6 text-muted">{about}</small>
                  <span className="mode-apply">
                    {t.apply}: <b>{apply}</b>
                  </span>
                </span>
                <span className="mode-check" aria-hidden />
              </button>
              {key === "auto" && (
                <details className="mode-details">
                  <summary>{t.gated}</summary>
                  <ul>
                    {t.list.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-[13px] text-muted">{t.loosen}</p>
    </section>
  );
}
