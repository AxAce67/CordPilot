import type { REST } from "@discordjs/rest";
import { Routes, type APIChannel, type APIRole } from "discord-api-types/v10";
import { changedWindow } from "./plan/order";
import { AFTER_CREATE_KEYS } from "./channel-attrs";
import type { ChannelRef, OverwritePlan, ParentRef, Plan, RoleRef, Step } from "./plan";
import { compareRoles } from "./snapshot";

export interface StepResult {
  index: number;
  ok: boolean;
  id?: string;
  error?: string;
}

export interface ApplyResult {
  ok: boolean;
  results: StepResult[];
}

export async function applyPlan(rest: REST, plan: Plan, opts: { reason?: string } = {}): Promise<ApplyResult> {
  const g = plan.guildId;
  const reason = opts.reason;
  const newRoles = new Map<string, string>();
  const newChannels = new Map<string, string>();
  const results: StepResult[] = [];

  const roleId = (r: RoleRef) => {
    if (r.kind === "role") return r.id;
    const id = newRoles.get(r.name);
    if (!id) throw new Error(`ロール「${r.name}」が作成されていません`);
    return id;
  };
  const channelId = (c: ChannelRef) => {
    if (c.kind === "existing") return c.id;
    const id = newChannels.get(c.ref);
    if (!id) throw new Error(`チャンネル ${c.ref} が作成されていません`);
    return id;
  };
  const parentId = (p: ParentRef) => (p === null ? null : channelId(p));
  const overwrites = (list: OverwritePlan[]) =>
    list.map((o) => ({
      id: o.target.kind === "member" ? o.target.id : roleId(o.target),
      type: o.target.kind === "member" ? 1 : 0,
      allow: o.allow,
      deny: o.deny,
    }));

  const sortedRoles = async () =>
    ((await rest.get(Routes.guildRoles(g))) as APIRole[]).filter((r) => r.id !== g).sort((a, b) => compareRoles(b, a));

  // Discord sets the given positions, sorts by (position, older first) and renumbers all roles 1..n.
  // A no-op update first removes ties and gaps, so the changed tail can then be numbered n..1 exactly.
  const reorderRoles = async (order: RoleRef[]) => {
    const desired = order.map(roleId);
    let roles = await sortedRoles();
    if (roles.map((r) => r.id).sort().join() !== [...desired].sort().join())
      throw new Error("ロールの構成が変わったため並び替えを中止しました");
    if (roles.some((r, i) => r.position !== roles.length - i)) {
      const lowest = roles.at(-1)!;
      await rest.patch(Routes.guildRoles(g), { reason, body: [{ id: lowest.id, position: lowest.position }] });
      roles = await sortedRoles();
    }
    const window = changedWindow(desired, roles.map((r) => r.id));
    if (!window) return;
    const tail = desired.slice(window[0]);
    await rest.patch(Routes.guildRoles(g), { reason, body: tail.map((id, i) => ({ id, position: tail.length - i })) });
  };

  const run = async (step: Step): Promise<string | undefined> => {
    const why = "reason" in step && step.reason ? `${reason}: ${step.reason}` : reason;
    switch (step.op) {
      case "create_role": {
        const role = (await rest.post(Routes.guildRoles(g), { reason, body: step.body })) as APIRole;
        newRoles.set(step.name, role.id);
        return role.id;
      }
      case "update_role":
        await rest.patch(Routes.guildRole(g, step.roleId), { reason, body: step.body });
        return;
      case "delete_role":
        await rest.delete(Routes.guildRole(g, step.roleId), { reason });
        return;
      case "reorder_roles":
        await reorderRoles(step.order);
        return;
      case "create_channel": {
        const later = Object.fromEntries(Object.entries(step.body).filter(([k]) => AFTER_CREATE_KEYS.has(k)));
        const now = Object.fromEntries(Object.entries(step.body).filter(([k]) => !AFTER_CREATE_KEYS.has(k)));
        const ch = (await rest.post(Routes.guildChannels(g), {
          reason,
          body: {
            ...now,
            name: step.name,
            type: step.type,
            parent_id: parentId(step.parent),
            ...(step.overwrites ? { permission_overwrites: overwrites(step.overwrites) } : {}),
          },
        })) as APIChannel;
        newChannels.set(step.ref, ch.id);
        if (Object.keys(later).length) await rest.patch(Routes.channel(ch.id), { reason, body: later });
        return ch.id;
      }
      case "update_channel":
        await rest.patch(Routes.channel(step.channelId), {
          reason,
          body: {
            ...step.body,
            ...(step.parent !== undefined ? { parent_id: parentId(step.parent) } : {}),
            ...(step.overwrites ? { permission_overwrites: overwrites(step.overwrites) } : {}),
          },
        });
        return;
      case "delete_channel":
        await rest.delete(Routes.channel(step.channelId), { reason });
        return;
      case "update_guild":
        await rest.patch(Routes.guild(g), {
          reason,
          body: {
            ...step.body,
            ...Object.fromEntries(Object.entries(step.channels).map(([k, ref]) => [k, ref && channelId(ref)])),
          },
        });
        return;
      case "add_member_role":
        await rest.put(Routes.guildMemberRole(g, step.userId, step.roleId), { reason: why });
        return;
      case "remove_member_role":
        await rest.delete(Routes.guildMemberRole(g, step.userId, step.roleId), { reason: why });
        return;
      case "update_member": {
        const minutes = step.timeoutMinutes;
        const timeout =
          minutes === undefined ? {} : { communication_disabled_until: minutes && new Date(Date.now() + minutes * 60_000).toISOString() };
        await rest.patch(Routes.guildMember(g, step.userId), { reason: why, body: { ...step.body, ...timeout } });
        return;
      }
      case "kick_member":
        await rest.delete(Routes.guildMember(g, step.userId), { reason: why });
        return;
      case "ban_member":
        await rest.put(Routes.guildBan(g, step.userId), { reason: why, body: { delete_message_seconds: step.deleteMessageSeconds } });
        return;
      case "unban_member":
        await rest.delete(Routes.guildBan(g, step.userId), { reason: why });
        return;
      case "reorder_channels":
        await rest.patch(Routes.guildChannels(g), {
          reason,
          body: step.groups.flatMap((grp) => grp.channels.map((c, position) => ({ id: channelId(c), position }))),
        });
        return;
    }
  };

  for (const [index, step] of plan.steps.entries()) {
    try {
      const id = await run(step);
      results.push({ index, ok: true, ...(id ? { id } : {}) });
    } catch (e) {
      results.push({ index, ok: false, error: e instanceof Error ? e.message : String(e) });
      return { ok: false, results };
    }
  }
  return { ok: true, results };
}
