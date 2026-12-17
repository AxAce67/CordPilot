import { t, type Key } from "../i18n";
import { isDangerous } from "../approval";
import type { Plan, Step } from "../plan";
import type { Snapshot } from "../snapshot";
import { actionLines } from "./actions";
import { createNamer, type Formatters } from "./context";
import { memberLines } from "./members";
import { moduleLines } from "./modules";
import { structureLines } from "./structure";

const COMPACT_THRESHOLD = 30;
const COMPACT_OTHERS = 20;
const SIGNS: Record<string, Key> = { "+": "Added", "~": "Changed", "-": "Removed", "↕": "Reordered" };
const formatters: Formatters<Step["op"]> = { ...structureLines, ...memberLines, ...actionLines, ...moduleLines };

export function formatPlan(plan: Plan, snap: Snapshot, opts: { compact?: boolean } = {}): string {
  const namer = createNamer(plan, snap);
  const line = (s: Step) =>
    // Text written by people may have line breaks, which must not look like further changes.
    (formatters[s.op] as (n: typeof namer, s: Step) => string[])(namer, s).map((x) => x.replace(/\n/g, "\n      "));

  const out: string[] = [`# ${snap.guild.name} (${snap.guild.id})`, ""];
  if (plan.steps.length === 0) out.push(t("No changes."));
  else if (opts.compact && plan.steps.length > COMPACT_THRESHOLD) {
    const counts = new Map<string, number>();
    for (const s of plan.steps) {
      const sign = line(s)[0]![0]!;
      counts.set(sign, (counts.get(sign) ?? 0) + 1);
    }
    out.push(
      `# ${t("Changes: {count} ({breakdown})", {
        count: plan.steps.length,
        breakdown: Object.entries(SIGNS)
          .flatMap(([sign, label]) => (counts.has(sign) ? [`${t(label)} ${counts.get(sign)}`] : []))
          .join(", "),
      })}`,
    );
    const dangerous = plan.steps.filter((s) => isDangerous(s, snap));
    if (dangerous.length) {
      out.push("", `# ${t("Dangerous changes: {count} (all shown)", { count: dangerous.length })}`);
      for (const s of dangerous) out.push(...line(s));
    }
    const others = plan.steps.filter((s) => !isDangerous(s, snap));
    if (others.length) {
      out.push(
        "",
        `# ${t("Other changes: {count}{shown}", { count: others.length, shown: others.length > COMPACT_OTHERS ? t(" (first {count})", { count: COMPACT_OTHERS }) : "" })}`,
      );
      for (const s of others.slice(0, COMPACT_OTHERS)) out.push(line(s)[0]!);
      if (others.length > COMPACT_OTHERS)
        out.push(t("…and {count} more (see all with get_operation)", { count: others.length - COMPACT_OTHERS }));
    }
  } else {
    out.push(`# ${t("Changes: {count}", { count: plan.steps.length })}`);
    for (const s of plan.steps) out.push(...line(s));
  }
  if (plan.issues.length) {
    out.push("");
    for (const i of plan.issues) out.push(`${i.level === "error" ? "[x]" : "[!]"} ${i.message}`);
  }
  return out.join("\n");
}
