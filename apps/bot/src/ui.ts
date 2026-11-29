import { EmbedBuilder, MessageFlags, type APIEmbedField, type InteractionReplyOptions } from "discord.js";

export const COLORS = { brand: 0x5865f2, success: 0x57f287, warning: 0xfee75c, danger: 0xed4245, muted: 0x99aab5 } as const;
export type Tone = keyof typeof COLORS;

export function embed(tone: Tone, title: string, description?: string, fields: APIEmbedField[] = []) {
  const e = new EmbedBuilder().setColor(COLORS[tone]).setTitle(title);
  if (description) e.setDescription(description);
  if (fields.length) e.addFields(fields);
  return e;
}

export function ephemeral(tone: Tone, text: string): InteractionReplyOptions & { flags: MessageFlags.Ephemeral } {
  const icon = { brand: "ℹ️", success: "✅", warning: "⚠️", danger: "❌", muted: "ℹ️" }[tone];
  return { embeds: [new EmbedBuilder().setColor(COLORS[tone]).setDescription(`${icon} ${text}`)], flags: MessageFlags.Ephemeral };
}

export const relativeTime = (date: Date) => `<t:${Math.floor(date.getTime() / 1000)}:R>`;
