import { t } from "../i18n";
import { compareRoles } from "../snapshot";
import type { PlanContext } from "./context";
import type { RoleRef, Step } from "./types";

// Declared keys swap among their own slots so undeclared items never move; new keys follow the previous declared key.
export function arrange(current: string[], declared: string[]): string[] {
  const declaredSet = new Set(declared);
  const existing = declared.filter((k) => current.includes(k));
  let i = 0;
  const result = current.map((k) => (declaredSet.has(k) ? existing[i++]! : k));
  declared.forEach((k, idx) => {
    if (result.includes(k)) return;
    const prev = declared
      .slice(0, idx)
      .reverse()
      .find((p) => result.includes(p));
    if (prev !== undefined) return void result.splice(result.indexOf(prev) + 1, 0, k);
    const next = declared.slice(idx + 1).find((n) => result.includes(n));
    result.splice(next !== undefined ? result.indexOf(next) : result.length, 0, k);
  });
  return result;
}

export function changedWindow(desired: string[], expected: string[]): [number, number] | undefined {
  const first = desired.findIndex((k, i) => k !== expected[i]);
  if (first === -1) return undefined;
  let last = desired.length - 1;
  while (desired[last] === expected[last]) last--;
  return [first, last];
}

const roleKey = (r: RoleRef) => (r.kind === "role" ? r.id : `new:${r.name}`);
const roleRef = (k: string): RoleRef =>
  k.startsWith("new:") ? { kind: "newRole", name: k.slice(4) } : { kind: "role", id: k };

export function planRoleOrder(ctx: PlanContext, declared: RoleRef[]): Step | undefined {
  const { snap } = ctx;
  const byId = new Map(snap.roles.map((r) => [r.id, r]));
  const current = snap.roles
    .filter((r) => r.id !== snap.guild.id)
    .sort((a, b) => compareRoles(b, a))
    .map((r) => r.id);
  const created = declared.filter((r) => r.kind === "newRole").map(roleKey);
  const desired = arrange(current, declared.map(roleKey));
  const window = changedWindow(desired, [...current, ...created]);
  if (!window) return undefined;

  const moved = desired.slice(window[0], window[1] + 1).flatMap((k) => byId.get(k) ?? []);
  for (const role of moved) {
    const who = ctx.whoCannotManage(role);
    if (who) {
      ctx.error(
        t('The role "{name}" is at or above the highest role of {who}, so it can\'t be moved', {
          name: role.name,
          who,
        }),
      );
      return undefined;
    }
  }
  return { op: "reorder_roles", order: desired.map(roleRef) };
}
