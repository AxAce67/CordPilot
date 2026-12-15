import { DANGEROUS_PERMISSIONS, fromBits, toBits } from "../permissions";
import type { RoleSpec } from "../spec";
import type { PlanContext } from "./context";
import type { ApiBody, RoleRef, Step } from "./types";

export function planRoles(ctx: PlanContext, roles: RoleSpec[]) {
  const creates: Step[] = [];
  const updates: Step[] = [];
  const declared: RoleRef[] = [];
  const { snap } = ctx;

  for (const r of roles) {
    const label = `ロール「${r.name}」`;
    if (ctx.specRoles.has(r.name)) {
      ctx.error(`${label}が重複して定義されています`);
      continue;
    }
    const existing = ctx.unique(
      snap.roles.filter((x) => (r.id ? x.id === r.id : x.name === r.name)),
      label,
    );
    if (existing === null) continue;
    if (r.id && !existing) {
      ctx.error(`${label}（ID ${r.id}）が見つかりません`);
      continue;
    }
    if (existing && ctx.claimedRoles.has(existing.id)) {
      ctx.error(`${label}が重複して定義されています`);
      continue;
    }

    const want: ApiBody = {};
    if (r.color !== undefined)
      want.color = typeof r.color === "number" ? r.color : Number.parseInt(r.color.replace("#", ""), 16);
    if (r.hoist !== undefined) want.hoist = r.hoist;
    if (r.mentionable !== undefined) want.mentionable = r.mentionable;
    if (r.icon !== undefined) {
      want.unicode_emoji = r.icon;
      if (r.icon && !snap.guild.features.includes("ROLE_ICONS"))
        ctx.error(`${label}: ロールアイコンはサーバーブーストのレベル2以上で使えます`);
    }
    const perms = r.permissions && toBits(r.permissions);
    if (perms !== undefined) want.permissions = perms.toString();
    const grant = (added: bigint) => {
      ctx.checkGrantable(added, label);
      if ((added & DANGEROUS_PERMISSIONS) !== 0n)
        ctx.warn(`${label}に強い権限を付与します (${fromBits(added & DANGEROUS_PERMISSIONS).join(", ")})`);
    };

    if (!existing) {
      ctx.specRoles.set(r.name, null);
      if (perms !== undefined) grant(perms);
      creates.push({ op: "create_role", name: r.name, body: { name: r.name, ...want } });
      declared.push({ kind: "newRole", name: r.name });
      continue;
    }
    ctx.specRoles.set(r.name, existing.id);
    ctx.claimedRoles.add(existing.id);
    if (existing.id !== snap.guild.id) declared.push({ kind: "role", id: existing.id });

    const current: ApiBody = {
      color: existing.color,
      hoist: existing.hoist,
      mentionable: existing.mentionable,
      unicode_emoji: existing.unicodeEmoji,
      permissions: existing.permissions,
    };
    const body: ApiBody = Object.fromEntries(Object.entries(want).filter(([k, v]) => current[k] !== v));
    if (existing.name !== r.name) {
      if (existing.id === snap.guild.id) ctx.error("@everyone ロールの名前は変更できません");
      else body.name = r.name;
    }
    if (body.permissions !== undefined) grant(perms! & ~BigInt(existing.permissions));
    if (Object.keys(body).length === 0) continue;

    const blocker = ctx.whoCannotManage(existing);
    if (existing.managed) ctx.error(`${label}は連携（Bot等）が管理しているため変更できません`);
    else if (blocker) ctx.error(`${label}は${blocker}の最上位ロール以上の位置にあるため変更できません`);
    updates.push({ op: "update_role", roleId: existing.id, name: existing.name, body });
  }
  return { creates, updates, declared };
}
