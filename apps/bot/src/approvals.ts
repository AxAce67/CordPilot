import { decideApproval, waitForOperation, type Ctx } from "@cordpilot/core";
import type { ButtonInteraction } from "discord.js";
import { COLORS } from "./ui";

export async function handleApproval(core: Ctx, interaction: ButtonInteraction): Promise<boolean> {
  const [prefix, action, operationId] = interaction.customId.split(":");
  if (prefix !== "cp" || !operationId) return false;
  await interaction.deferUpdate();
  const result = await decideApproval(core, operationId, interaction.user.id, action === "approve");
  const embed = interaction.message.embeds[0]?.toJSON() ?? {};
  const finish = (color: number, content: string) => interaction.editReply({ content, embeds: [{ ...embed, color }], components: [] });
  if (!result.ok) {
    if (result.message.startsWith("承認できるのは")) await interaction.followUp({ content: result.message });
    else await finish(COLORS.muted, result.message);
    return true;
  }
  if (result.status === "declined") {
    await finish(COLORS.danger, "却下しました。適用していません。");
    return true;
  }
  await finish(COLORS.brand, result.message);
  const op = await waitForOperation(core, result.actor, operationId, Number.POSITIVE_INFINITY);
  if (op.status === "applied") await finish(COLORS.success, [`✅ ${op.progress.total}件を適用しました。`, ...op.outputs].join("\n"));
  else await finish(COLORS.danger, `❌ ${op.progress.done}/${op.progress.total}件で失敗しました: ${op.error}`);
  return true;
}
