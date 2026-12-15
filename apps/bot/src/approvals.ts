import {
  AccessDenied,
  decideApproval,
  matchLang,
  t,
  userLang,
  waitForOperation,
  withLang,
  type Ctx,
} from "@cordpilot/core";
import type { ButtonInteraction } from "discord.js";
import { COLORS } from "./ui";

export async function handleApproval(core: Ctx, interaction: ButtonInteraction): Promise<boolean> {
  const [prefix, action, operationId] = interaction.customId.split(":");
  if (prefix !== "cp" || !operationId || (action !== "approve" && action !== "decline") || interaction.inGuild())
    return false;
  await interaction.deferUpdate();
  // The same language as the request, so the rebuilt plan and the replies match it.
  const lang = (await userLang(core, interaction.user.id)) ?? matchLang(interaction.locale) ?? "en";
  return withLang(lang, () => decide(core, interaction, operationId, action === "approve"));
}

async function decide(core: Ctx, interaction: ButtonInteraction, operationId: string, approve: boolean) {
  let result;
  try {
    result = await decideApproval(
      core,
      operationId,
      {
        via: "dm",
        userId: interaction.user.id,
        channelId: interaction.channelId,
        messageId: interaction.message.id,
      },
      approve,
    );
  } catch (error) {
    if (!(error instanceof AccessDenied)) throw error;
    await interaction.followUp({ content: error.message });
    return true;
  }
  const embed = interaction.message.embeds[0]?.toJSON() ?? {};
  const finish = (color: number, content: string) =>
    interaction.editReply({ content, embeds: [{ ...embed, color }], components: [] });
  if (!result.ok) {
    if (result.forbidden || result.retryable) await interaction.followUp({ content: result.message });
    else await finish(COLORS.muted, result.message);
    return true;
  }
  if (result.status === "declined") {
    await finish(COLORS.danger, t("Declined. Nothing was applied."));
    return true;
  }
  await finish(COLORS.brand, result.message);
  const op = await waitForOperation(core, result.actor, operationId, Number.POSITIVE_INFINITY);
  if (op.status === "applied")
    await finish(
      COLORS.success,
      [t("Changes applied: {total}", { total: op.progress.total }), ...op.outputs].join("\n"),
    );
  else
    await finish(
      COLORS.danger,
      t("Failed after {done} of {total} changes: {error}", {
        done: op.progress.done,
        total: op.progress.total,
        error: op.error,
      }),
    );
  return true;
}
