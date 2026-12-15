import { t } from "../i18n";
import { stableStringify } from "../util";
import { createHash } from "node:crypto";
import { PermissionFlagsBits as P } from "discord-api-types/v10";
import type { Ctx, Actor } from "../access";
import { canUseChannel } from "../effective";
import { canAssign, readCommunity, staffRoles } from "../modules/community";
import { getModuleConfig } from "../modules/store";
import { TICKET_MODULE, type TicketsConfig } from "../modules/tickets";
import { PlanContext } from "../plan/context";
import type { Plan } from "../plan/types";
import type { AccessSnapshot } from "../snapshot";

import { MessageSchema, type Publication, type Control } from "./schema";
import { ownedPost } from "./store";

function roleIds(button: Control) {
  if (button.type === "menu") return button.roles;
  return "role" in button ? [button.role] : [];
}
export async function validatePost(ctx: Ctx, snap: AccessSnapshot, v: Publication) {
  const check = new PlanContext(snap);
  const channel = snap.channels.find((c) => c.id === v.channel && [0, 5].includes(c.type));
  if (!channel) check.error(t("The destination was not found"));
  let flags: bigint = P.SendMessages;
  if (v.embeds?.length) flags |= P.EmbedLinks;
  if (v.files?.length) flags |= P.AttachFiles;
  if (v.mentions) flags |= P.MentionEveryone;
  if (v.sender) flags |= P.ManageWebhooks;
  if (channel && !canUseChannel(snap, channel.id, flags)) check.error(t("Permissions are missing in the destination"));
  const controls = v.controls ?? [];
  const ids = controls.flatMap(roleIds);
  if (ids.length) {
    check.requirePermission(P.ManageRoles, "Manage Roles");
    const [staff, community] = await Promise.all([staffRoles(ctx, snap.guild.id), readCommunity(ctx, snap.guild.id)]);
    const gate = community?.verification;
    if (gate) {
      staff.add(gate.verified);
      if (gate.pending) staff.add(gate.pending);
    }
    for (const id of ids)
      if (staff.has(id) || !canAssign(check, id)) check.error(t("This role can't be given: {role}", { role: id }));
  }
  if (controls.some((c) => c.type === "ticket")) {
    const config = (await getModuleConfig(ctx, snap.guild.id, TICKET_MODULE)) as TicketsConfig | null;
    for (const c of controls)
      if (
        c.type === "ticket" &&
        (!config?.enabled || !config.panels.some((p) => p.key === c.panel && p.types.includes(c.ticket)))
      )
        check.error(t("Check the ticket settings"));
  }
  return check.issues;
}

export async function publicationPlan(ctx: Ctx, actor: Actor, snap: AccessSnapshot, raw: unknown) {
  const input = MessageSchema.parse(raw);
  const guildId = snap.guild.id;
  const issues = await validatePost(ctx, snap, input);
  if (input.at && Date.parse(input.at) <= Date.now())
    issues.push({ level: "error", message: t("The scheduled time has passed") });
  if (input.at && !actor.userId)
    issues.push({
      level: "warning",
      message: t("Scheduled posts are sent while this MCP server or the API server is running"),
    });
  let before: Publication | null = null;
  if (input.edit) {
    const old = await ownedPost(ctx, actor, guildId, input.edit);
    if (old.sender || old.channel !== input.channel || !!old.sections !== !!input.sections)
      issues.push({ level: "error", message: t("The channel, format and sender can't be changed") });
    before = { ...old, edit: input.edit, at: undefined, repeat: undefined };
  }
  const files = input.files?.map((f) => ({
    name: f.name,
    sha256: createHash("sha256").update(f.data, "base64").digest("hex"),
  }));
  const previous = before ? createHash("sha256").update(stableStringify(before)).digest("hex") : undefined;
  const summary = JSON.stringify(JSON.parse(stableStringify({ ...input, files, previous })), null, 2);
  const plan: Plan = { guildId, issues, steps: [{ op: "publish", channelId: input.channel, summary }] };
  return { plan, input, before: before ?? {} };
}
