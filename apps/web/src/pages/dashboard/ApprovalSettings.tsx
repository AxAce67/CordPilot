import { type Key } from "../../i18n";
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

const SHORT: Record<Mode, Key> = {
  readonly: "Inspect and draft only",
  always: "DM approval before every change",
  auto: "DM approval for high-impact changes",
  off: "Apply without approval",
};
const ROWS: [Key, Key?][] = [
  ["Inspects the server"],
  ["Drafts changes"],
  ["Applies routine changes", "Creating channels, renaming, editing topics and similar"],
  ["Applies high-impact changes"],
];
const RESULTS: Record<Result, Key> = { yes: "Right away", dm: "After DM approval", no: "Not allowed" };
const HIGH_IMPACT: Key[] = [
  "Deletions (channels, roles, messages and more)",
  "Permission changes and granting powerful roles",
  "Timeouts, kicks, bans and pruning",
  "Role order, server settings, AutoMod and onboarding",
  "Announcements, lockdowns, warnings and notes, member admission",
  "Verification, security, logging and automation settings",
];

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
  const { t, label } = useLabels();
  const pick = async (key: Mode) => {
    if (key === mode) return;
    const title = t("Change AI permissions to “{label}”?", { label: label(key) });
    if (await ask({ title, action: t("Change"), danger: key === "off" })) save(key);
  };
  const [routine, impact] = MATRIX[mode];
  return (
    <section className="settings-section">
      <h2>{t("AI permissions")}</h2>
      <p className="settings-lead">
        {t(
          "Decide how much AI apps such as Claude Code and Codex may do on this server. Changes you make yourself in the dashboard always apply directly.",
        )}
      </p>
      <div role="radiogroup" aria-label={t("AI permissions")} className="settings-rows">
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
                  {key === "always" && <span className="mode-badge">{t("Recommended")}</span>}
                </span>
                <span className="block text-[13px] text-muted">{t(SHORT[key])}</span>
              </span>
              <span className="mode-radio" aria-hidden />
            </button>
          );
        })}
      </div>

      <div className="mode-summary">
        <p className="mb-2 text-[13px] font-medium">{t("With “{name}”, the AI", { name: label(mode) })}</p>
        <dl>
          {ROWS.map(([row, examples], i) => (
            <div key={row}>
              <dt>
                {t(row)}
                {examples && <small>{t(examples)}</small>}
              </dt>
              <dd>
                {i < 2 ? (
                  <Outcome result="yes" text={t("Allowed")} />
                ) : (
                  <Outcome result={i === 2 ? routine : impact} text={t(RESULTS[i === 2 ? routine : impact])} />
                )}
              </dd>
            </div>
          ))}
        </dl>
        <details className="mode-details">
          <summary>{t("What counts as high-impact")}</summary>
          <ul>
            {HIGH_IMPACT.map((item) => (
              <li key={item}>{t(item)}</li>
            ))}
          </ul>
        </details>
      </div>
      <p className="mt-3 text-[13px] leading-6 text-muted">
        {t("Relaxing the mode takes effect once you approve it in a Discord DM.")}{" "}
        <Link to="/dashboard/account" className="underline">
          {t("See connected AI apps in your account settings.")}
        </Link>
      </p>
    </section>
  );
}
