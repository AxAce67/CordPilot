import { t } from "../i18n";
import { Routes } from "discord-api-types/v10";
import type { Handlers } from "./context";

export const memberSteps: Handlers<
  | "add_member_role"
  | "remove_member_role"
  | "update_member"
  | "kick_member"
  | "ban_member"
  | "unban_member"
  | "prune_members"
> = {
  add_member_role: async ({ rest, g, why }, step) => {
    await rest.put(Routes.guildMemberRole(g, step.userId, step.roleId), { reason: why });
  },
  remove_member_role: async ({ rest, g, why }, step) => {
    await rest.delete(Routes.guildMemberRole(g, step.userId, step.roleId), { reason: why });
  },
  update_member: async ({ rest, g, why }, step) => {
    const minutes = step.timeoutMinutes;
    const timeout =
      minutes === undefined
        ? {}
        : { communication_disabled_until: minutes && new Date(Date.now() + minutes * 60_000).toISOString() };
    await rest.patch(Routes.guildMember(g, step.userId), { reason: why, body: { ...step.body, ...timeout } });
  },
  kick_member: async ({ rest, g, why }, step) => {
    await rest.delete(Routes.guildMember(g, step.userId), { reason: why });
  },
  ban_member: async ({ rest, g, why }, step) => {
    await rest.put(Routes.guildBan(g, step.userId), {
      reason: why,
      body: { delete_message_seconds: step.deleteMessageSeconds },
    });
  },
  unban_member: async ({ rest, g, why }, step) => {
    await rest.delete(Routes.guildBan(g, step.userId), { reason: why });
  },
  prune_members: async ({ rest, g, why }, step) => {
    const res = (await rest.post(Routes.guildPrune(g), {
      reason: why,
      body: { days: step.days, ...(step.roles.length ? { include_roles: step.roles } : {}), compute_prune_count: true },
    })) as { pruned: number | null };
    return { output: t("Members pruned: {count}", { count: res.pruned ?? step.count }) };
  },
};
