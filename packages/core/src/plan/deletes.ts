import { ChannelType } from "discord-api-types/v10";
import type { ServerSpec } from "../spec";
import { normalizeChannelName } from "./channels";
import type { PlanContext } from "./context";
import type { Step } from "./types";

export function planDeletes(ctx: PlanContext, del: ServerSpec["delete"]) {
  const { snap } = ctx;
  const channels: Step[] = [];
  const roles: Step[] = [];

  const deletingChannels = new Set<string>();
  for (const ref of del.channels) {
    const label = `削除対象のチャンネル「${ref}」`;
    const byId = snap.channels.filter((c) => c.id === ref);
    const c = ctx.unique(
      byId.length ? byId : snap.channels.filter((c) => c.name === ref || c.name === normalizeChannelName(ref, c.type)),
      label,
    );
    if (c === null || deletingChannels.has(c?.id ?? "")) continue;
    if (!c) {
      ctx.warn(`${label}が見つからないためスキップします`);
      continue;
    }
    if (ctx.claimedChannels.has(c.id)) {
      ctx.error(`「${c.name}」はspecで定義されているのに削除対象にもなっています`);
      continue;
    }
    deletingChannels.add(c.id);
    channels.push({ op: "delete_channel", channelId: c.id, name: c.name, type: c.type });
  }
  for (const s of channels) {
    if (s.op !== "delete_channel" || s.type !== ChannelType.GuildCategory) continue;
    const orphans = snap.channels.filter((c) => c.parentId === s.channelId && !deletingChannels.has(c.id)).length;
    if (orphans > 0) ctx.warn(`カテゴリ「${s.name}」を削除すると、中の${orphans}チャンネルはカテゴリなしになります`);
  }

  const deletingRoles = new Set<string>();
  for (const ref of del.roles) {
    const label = `削除対象のロール「${ref}」`;
    const byId = snap.roles.filter((r) => r.id === ref);
    const r = ctx.unique(byId.length ? byId : snap.roles.filter((r) => r.name === ref), label);
    if (r === null || deletingRoles.has(r?.id ?? "")) continue;
    if (!r) {
      ctx.warn(`${label}が見つからないためスキップします`);
      continue;
    }
    const blocker = ctx.whoCannotManage(r);
    if (r.id === snap.guild.id) ctx.error("@everyone ロールは削除できません");
    else if (r.managed) ctx.error(`ロール「${r.name}」は連携（Bot等）が管理しているため削除できません`);
    else if (blocker) ctx.error(`ロール「${r.name}」は${blocker}の最上位ロール以上の位置にあるため削除できません`);
    else if (ctx.claimedRoles.has(r.id))
      ctx.error(`ロール「${r.name}」はspecで定義されているのに削除対象にもなっています`);
    else {
      deletingRoles.add(r.id);
      roles.push({ op: "delete_role", roleId: r.id, name: r.name });
    }
  }
  return { channels, roles };
}
