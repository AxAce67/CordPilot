import { t } from "../i18n";
import { DANGEROUS_PERMISSIONS, fromBits, toBits } from "../permissions";
import type { SnapChannel } from "../snapshot";
import type { OverwriteSpec } from "../spec";
import type { PlanContext } from "./context";
import { resolveRole } from "./refs";
import type { OverwritePlan, OverwriteTarget } from "./types";

function resolveTarget(ctx: PlanContext, ref: string, label: string): OverwriteTarget | undefined {
  const member = ref.match(/^member:(\d{17,20})$/);
  return member ? { kind: "member", id: member[1]! } : resolveRole(ctx, ref, label);
}

export function buildOverwrites(
  ctx: PlanContext,
  specs: OverwriteSpec[],
  current: SnapChannel | undefined,
  label: string,
): OverwritePlan[] {
  const out: OverwritePlan[] = [];
  const seen = new Set<string>();
  for (const o of specs) {
    const target = resolveTarget(ctx, o.target, label);
    if (!target) continue;
    const key = target.kind === "newRole" ? `new:${target.name}` : target.id;
    if (seen.has(key)) {
      ctx.error(t('{label}: "{target}" has more than one permission overwrite', { label, target: o.target }));
      continue;
    }
    seen.add(key);

    const allow = toBits(o.allow);
    const deny = toBits(o.deny);
    if ((allow & deny) !== 0n)
      ctx.error(
        t('{label}: the same permission is both allowed and denied for "{target}"', { label, target: o.target }),
      );
    ctx.checkGrantable(allow | deny, label);
    if (key === ctx.snap.guild.id && (allow & DANGEROUS_PERMISSIONS) !== 0n)
      ctx.warn(
        t("{label}: gives @everyone powerful permissions ({permissions})", {
          label,
          permissions: fromBits(allow & DANGEROUS_PERMISSIONS).join(", "),
        }),
      );
    if (allow !== 0n || deny !== 0n) out.push({ target, allow: allow.toString(), deny: deny.toString() });
  }
  // Member overwrites not mentioned in the spec are kept, so a role-only spec never drops them.
  for (const o of current?.overwrites ?? []) {
    if (o.type === 1 && !seen.has(o.id))
      out.push({ target: { kind: "member", id: o.id }, allow: o.allow, deny: o.deny });
  }
  return out;
}

export function currentOverwrites(channel: SnapChannel): OverwritePlan[] {
  return channel.overwrites
    .filter((o) => o.allow !== "0" || o.deny !== "0")
    .map((o) => ({ target: { kind: o.type === 1 ? "member" : "role", id: o.id }, allow: o.allow, deny: o.deny }));
}

export function overwritesEqual(desired: OverwritePlan[], current: SnapChannel): boolean {
  if (desired.some((o) => o.target.kind === "newRole")) return false;
  const key = (id: string, allow: string, deny: string) => `${id}:${allow}:${deny}`;
  const a = desired.map((o) => key((o.target as { id: string }).id, o.allow, o.deny)).sort();
  const b = current.overwrites
    .filter((o) => o.allow !== "0" || o.deny !== "0")
    .map((o) => key(o.id, o.allow, o.deny))
    .sort();
  return a.join("|") === b.join("|");
}
