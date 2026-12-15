import { MessageFlags } from "discord.js";

export const COLORS = {
  brand: 0x5865f2,
  success: 0x23a55a,
  warning: 0xf0b232,
  danger: 0xda373c,
  muted: 0x80848e,
  staff: 0x4e5058,
} as const;
export type Tone = keyof typeof COLORS;

export function notice(tone: Tone, content: string) {
  return { embeds: [{ color: COLORS[tone], description: content }] };
}

export function ephemeral(tone: Tone, content: string) {
  return { ...notice(tone, content), flags: MessageFlags.Ephemeral } as const;
}

export const relativeTime = (date: Date) => `<t:${Math.floor(date.getTime() / 1000)}:R>`;
export const shortTime = (date: Date) => `<t:${Math.floor(date.getTime() / 1000)}:f>`;
