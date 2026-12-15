import { Routes } from "discord-api-types/v10";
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
    if (!opts.lockdown) throw new Error("ロック操作が利用できません");
    await opts.lockdown(step);
  },
  trap_notice: async ({ rest, channelId }, step) => {
    const id = step.channelId === "new" ? channelId({ kind: "new", ref: "security-trap" }) : step.channelId;
    await rest.post(Routes.channelMessages(id), {
      body: {
        embeds: [
          {
            title: "投稿禁止 / Do not post here",
            description:
              "スパム対策用のチャンネルです。投稿すると利用が制限される場合があります。\nPosting here may restrict your access.",
          },
        ],
        allowed_mentions: { parse: [] },
      },
    });
  },
  publish: async ({ opts }) => {
    if (!opts.publish) throw new Error("配信機能を利用できません");
    return opts.publish();
  },
  staff_case: async ({ g, opts, sendDm }, step) => {
    if (!opts.saveCase) throw new Error("記録できません");
    await opts.saveCase(step);
    if (!step.dm || step.entry.action !== "warn") return;
    try {
      await sendDm(step.entry.user, `CordPilot · ${g} · 警告 / Warning (+${step.entry.points})\n${step.entry.reason}`);
    } catch {
      return { output: "警告は記録されましたが、DMを送信できませんでした" };
    }
    return { output: "DMを送信しました" };
  },
  assign_ticket: async ({ opts }, step) => {
    if (!opts.assignTicket) throw new Error("担当を変更できません");
    await opts.assignTicket(step);
  },
  review_member: async ({ opts }, step) => {
    if (!opts.reviewMember) throw new Error("参加を確認できません");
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
    if (!opts.writeModuleConfig) throw new Error("設定を保存できません");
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
