import type { REST } from "@discordjs/rest";
import { ChannelType, Routes, type APIChannel, type APIRole } from "discord-api-types/v10";
import type { OverwritePlan, ParentRef, Plan, Step } from "./plan";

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
  const newRoles = new Map<string, string>();
  const newCategories = new Map<string, string>();
  const reason = opts.reason;
  const results: StepResult[] = [];

  const overwrites = (list: OverwritePlan[] | undefined) =>
    list?.map((o) => {
      let id: string;
      if (o.target.kind === "newRole") {
        const created = newRoles.get(o.target.name);
        if (!created) throw new Error(`ロール「${o.target.name}」が作成されていません`);
        id = created;
      } else id = o.target.id;
      return { id, type: o.target.kind === "member" ? 1 : 0, allow: o.allow, deny: o.deny };
    });

  const parentId = (p: ParentRef): string | null => {
    if (p === null) return null;
    if (p.kind === "existing") return p.id;
    const id = newCategories.get(p.name);
    if (!id) throw new Error(`カテゴリ「${p.name}」が作成されていません`);
    return id;
  };

  const run = async (step: Step): Promise<string | undefined> => {
    const g = plan.guildId;
    switch (step.op) {
      case "create_role": {
        const role = (await rest.post(Routes.guildRoles(g), {
          reason,
          body: {
            name: step.name,
            color: step.color,
            hoist: step.hoist,
            mentionable: step.mentionable,
            permissions: step.permissions,
          },
        })) as APIRole;
        newRoles.set(step.name, role.id);
        return role.id;
      }
      case "update_role":
        await rest.patch(Routes.guildRole(g, step.roleId), { reason, body: step.changes });
        return;
      case "delete_role":
        await rest.delete(Routes.guildRole(g, step.roleId), { reason });
        return;
      case "create_channel": {
        const ch = (await rest.post(Routes.guildChannels(g), {
          reason,
          body: {
            name: step.name,
            type: step.type,
            parent_id: parentId(step.parent),
            topic: step.topic,
            nsfw: step.nsfw,
            rate_limit_per_user: step.rateLimitPerUser,
            permission_overwrites: overwrites(step.overwrites),
          },
        })) as APIChannel;
        if (step.type === ChannelType.GuildCategory) newCategories.set(step.name, ch.id);
        return ch.id;
      }
      case "update_channel": {
        const c = step.changes;
        await rest.patch(Routes.channel(step.channelId), {
          reason,
          body: {
            ...(c.parent !== undefined ? { parent_id: parentId(c.parent) } : {}),
            name: c.name,
            topic: c.topic,
            nsfw: c.nsfw,
            rate_limit_per_user: c.rateLimitPerUser,
            permission_overwrites: overwrites(c.overwrites),
          },
        });
        return;
      }
      case "delete_channel":
        await rest.delete(Routes.channel(step.channelId), { reason });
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
