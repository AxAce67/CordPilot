import { t } from "../i18n";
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
    const label = t('Channel to delete "{ref}"', { ref });
    const byId = snap.channels.filter((c) => c.id === ref);
    const c = ctx.unique(
      byId.length ? byId : snap.channels.filter((c) => c.name === ref || c.name === normalizeChannelName(ref, c.type)),
      label,
    );
    if (c === null || deletingChannels.has(c?.id ?? "")) continue;
    if (!c) {
      ctx.warn(t("{label} was not found, so it is skipped", { label }));
      continue;
    }
    if (ctx.claimedChannels.has(c.id)) {
      ctx.error(t('"{name}" is both defined in the spec and marked for deletion', { name: c.name }));
      continue;
    }
    deletingChannels.add(c.id);
    channels.push({ op: "delete_channel", channelId: c.id, name: c.name, type: c.type });
  }
  for (const s of channels) {
    if (s.op !== "delete_channel" || s.type !== ChannelType.GuildCategory) continue;
    const orphans = snap.channels.filter((c) => c.parentId === s.channelId && !deletingChannels.has(c.id));
    if (orphans.length)
      ctx.warn(
        t('Deleting the category "{name}" leaves these channels without a category: {channels}', {
          name: s.name,
          channels: orphans.map((c) => c.name).join(", "),
        }),
      );
  }

  const deletingRoles = new Set<string>();
  for (const ref of del.roles) {
    const label = t('Role to delete "{ref}"', { ref });
    const byId = snap.roles.filter((r) => r.id === ref);
    const r = ctx.unique(byId.length ? byId : snap.roles.filter((r) => r.name === ref), label);
    if (r === null || deletingRoles.has(r?.id ?? "")) continue;
    if (!r) {
      ctx.warn(t("{label} was not found, so it is skipped", { label }));
      continue;
    }
    const blocker = ctx.whoCannotManage(r);
    if (r.id === snap.guild.id) ctx.error(t("The @everyone role can't be deleted"));
    else if (r.managed)
      ctx.error(
        t('The role "{name}" is managed by an integration such as a bot, so it can\'t be deleted', { name: r.name }),
      );
    else if (blocker)
      ctx.error(
        t('The role "{name}" is at or above the highest role of {who}, so it can\'t be deleted', {
          name: r.name,
          who: blocker,
        }),
      );
    else if (ctx.claimedRoles.has(r.id))
      ctx.error(t('The role "{name}" is both defined in the spec and marked for deletion', { name: r.name }));
    else {
      deletingRoles.add(r.id);
      roles.push({ op: "delete_role", roleId: r.id, name: r.name });
    }
  }
  return { channels, roles };
}
