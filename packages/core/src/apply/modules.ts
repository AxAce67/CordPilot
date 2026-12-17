import { t } from "../i18n";
import { Routes, type APIGuild } from "discord-api-types/v10";
import type { Handlers } from "./context";

export const moduleSteps: Handlers<
  | "set_approval_mode"
  | "lockdown"
  | "trap_notice"
  | "publish"
  | "staff_case"
  | "assign_ticket"
  | "review_member"
  | "post_panel"
  | "update_panel"
  | "delete_panel_message"
  | "set_module_config"
> = {
  set_approval_mode: async () => {},
  lockdown: async ({ opts }, step) => {
    if (!opts.lockdown) throw new Error(t("Locking is not available"));
    await opts.lockdown(step);
  },
  trap_notice: async ({ rest, channelId }, step) => {
    const id = step.channelId === "new" ? channelId({ kind: "new", ref: "security-trap" }) : step.channelId;
    await rest.post(Routes.channelMessages(id), {
      body: {
        embeds: [
          {
            title: t("Do not post here"),
            description: t("This channel is a trap for spam. Posting here may restrict your access."),
          },
        ],
        allowed_mentions: { parse: [] },
      },
    });
  },
  publish: async ({ opts }) => {
    if (!opts.publish) throw new Error(t("Publishing is not available"));
    return opts.publish();
  },
  staff_case: async ({ g, rest, opts, sendDm }, step) => {
    if (!opts.saveCase) throw new Error(t("Could not record this"));
    await opts.saveCase(step);
    if (!step.dm || step.entry.action !== "warn") return;
    try {
      const { name } = (await rest.get(Routes.guild(g))) as APIGuild;
      await sendDm(
        step.entry.user,
        t("**Warning from {guild}** (+{points} points)\n{reason}", {
          guild: name,
          points: step.entry.points,
          reason: step.entry.reason,
        }),
      );
    } catch {
      return { output: t("The warning was recorded, but the DM could not be sent") };
    }
    return { output: t("The DM was sent") };
  },
  assign_ticket: async ({ opts }, step) => {
    if (!opts.assignTicket) throw new Error(t("Could not change who handles the ticket"));
    await opts.assignTicket(step);
  },
  review_member: async ({ opts }, step) => {
    if (!opts.reviewMember) throw new Error(t("Could not review the member"));
    await opts.reviewMember(step);
  },
  post_panel: async ({ rest, postedPanels }, step) => {
    const m = (await rest.post(Routes.channelMessages(step.channelId), { body: step.body })) as { id: string };
    postedPanels.set(step.panelKey, m.id);
    return { id: m.id };
  },
  update_panel: async ({ rest }, step) => {
    await rest.patch(Routes.channelMessage(step.channelId, step.messageId), { body: step.body });
  },
  delete_panel_message: async ({ rest }, step) => {
    await rest.delete(Routes.channelMessage(step.channelId, step.messageId)).catch(() => {});
  },
  set_module_config: async ({ opts, channelId, postedPanels }, step) => {
    if (!opts.writeModuleConfig) throw new Error(t("Could not save the settings"));
    const config = step.config as {
      verification?: { messageId?: string };
      panels?: { key: string; messageId?: string }[];
      trap?: string;
    } | null;
    if (step.module === "community" && config?.verification && postedPanels.has("verify"))
      config.verification.messageId = postedPanels.get("verify")!;
    for (const p of config?.panels ?? []) p.messageId = postedPanels.get(p.key) ?? p.messageId;
    if (step.module === "security" && config?.trap === "new")
      await opts.writeModuleConfig(step.module, { ...config, trap: channelId({ kind: "new", ref: "security-trap" }) });
    else await opts.writeModuleConfig(step.module, config);
  },
};
