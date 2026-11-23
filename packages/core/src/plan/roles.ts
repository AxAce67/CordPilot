import { DANGEROUS_PERMISSIONS, fromBits, toBits } from "../permissions";
import type { RoleSpec } from "../spec";
import type { PlanContext } from "./context";
import type { RoleFields, Step } from "./types";

export function planRoles(ctx: PlanContext, roles: RoleSpec[]) {
  const creates: Step[] = [];
  const updates: Step[] = [];
  const { snap } = ctx;

  for (const r of roles) {
    const label = `ロール「${r.name}」`;
    if (ctx.specRoles.has(r.name)) {
      ctx.error(`${label}が重複して定義されています`);
      continue;
    }
    const existing = ctx.unique(snap.roles.filter((x) => (r.id ? x.id === r.id : x.name === r.name)), label);
    if (existing === null) continue;
    if (r.id && !existing) {
      ctx.error(`${label}（ID ${r.id}）が見つかりません`);
      continue;
    }
    if (existing && ctx.claimedRoles.has(existing.id)) {
      ctx.error(`${label}が重複して定義されています`);
      continue;
    }

    const fields: RoleFields = {};
    if (r.color !== undefined) fields.color = typeof r.color === "number" ? r.color : Number.parseInt(r.color.replace("#", ""), 16);
    if (r.hoist !== undefined) fields.hoist = r.hoist;
    if (r.mentionable !== undefined) fields.mentionable = r.mentionable;
    const perms = r.permissions && toBits(r.permissions);
    if (perms !== undefined) fields.permissions = perms.toString();
    const grant = (added: bigint) => {
      ctx.checkGrantable(added, label);
      if ((added & DANGEROUS_PERMISSIONS) !== 0n)
        ctx.warn(`${label}に強い権限を付与します (${fromBits(added & DANGEROUS_PERMISSIONS).join(", ")})`);
    };

    if (!existing) {
      ctx.specRoles.set(r.name, null);
      if (perms !== undefined) grant(perms);
      creates.push({ op: "create_role", name: r.name, ...fields });
      continue;
    }
    ctx.specRoles.set(r.name, existing.id);
    ctx.claimedRoles.add(existing.id);

    const changes: RoleFields & { name?: string } = {};
    if (existing.name !== r.name) {
      if (existing.id === snap.guild.id) ctx.error("@everyone ロールの名前は変更できません");
      else changes.name = r.name;
    }
    if (fields.color !== undefined && fields.color !== existing.color) changes.color = fields.color;
    if (fields.hoist !== undefined && fields.hoist !== existing.hoist) changes.hoist = fields.hoist;
    if (fields.mentionable !== undefined && fields.mentionable !== existing.mentionable) changes.mentionable = fields.mentionable;
    if (perms !== undefined && perms !== BigInt(existing.permissions)) {
      changes.permissions = fields.permissions;
      grant(perms & ~BigInt(existing.permissions));
    }
    if (Object.keys(changes).length === 0) continue;

    const blocker = ctx.whoCannotManage(existing);
    if (existing.managed) ctx.error(`${label}は連携（Bot等）が管理しているため変更できません`);
    else if (blocker) ctx.error(`${label}は${blocker}の最上位ロール以上の位置にあるため変更できません`);
    updates.push({ op: "update_role", roleId: existing.id, name: existing.name, changes });
  }
  return { creates, updates };
}
