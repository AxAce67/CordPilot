import { ContainerBuilder, MessageFlags, SeparatorBuilder, SeparatorSpacingSize, TextDisplayBuilder } from "discord.js";

export const COLORS = {
  brand: 0x5865f2,
  success: 0x23a55a,
  warning: 0xf0b232,
  danger: 0xda373c,
  muted: 0x80848e,
  staff: 0x4e5058,
} as const;
export type Tone = keyof typeof COLORS;

export const V2 = MessageFlags.IsComponentsV2;

export const text = (content: string) => new TextDisplayBuilder().setContent(content);
export const divider = () => new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small);

export function notice(tone: Tone, content: string) {
  return new ContainerBuilder().setAccentColor(COLORS[tone]).addTextDisplayComponents(text(content));
}

export function ephemeral(tone: Tone, content: string) {
  return { components: [notice(tone, content)], flags: MessageFlags.Ephemeral | V2 } as const;
}

export const relativeTime = (date: Date) => `<t:${Math.floor(date.getTime() / 1000)}:R>`;
export const shortTime = (date: Date) => `<t:${Math.floor(date.getTime() / 1000)}:f>`;
