import { PermissionFlagsBits } from "discord-api-types/v10";
import { z } from "zod";

export type PermissionName = keyof typeof PermissionFlagsBits;

const ALL_NAMES = Object.keys(PermissionFlagsBits) as PermissionName[];

export const PermissionNameSchema = z.enum(ALL_NAMES as [PermissionName, ...PermissionName[]]);

// Some bits have deprecated aliases (ManageEmojisAndStickers); keep the later, current name.
const CANONICAL_NAMES: PermissionName[] = (() => {
  const byBit = new Map<bigint, PermissionName>();
  for (const name of ALL_NAMES) byBit.set(PermissionFlagsBits[name], name);
  return [...byBit.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, n]) => n);
})();

export const ALL_PERMISSIONS: bigint = ALL_NAMES.reduce((acc, n) => acc | PermissionFlagsBits[n], 0n);

export function toBits(names: readonly PermissionName[] = []): bigint {
  return names.reduce((acc, n) => acc | PermissionFlagsBits[n], 0n);
}

export function fromBits(bits: bigint | string): PermissionName[] {
  const b = BigInt(bits);
  return CANONICAL_NAMES.filter((n) => (b & PermissionFlagsBits[n]) === PermissionFlagsBits[n]);
}

export function has(bits: bigint, flag: bigint): boolean {
  return (bits & flag) === flag;
}

export const DANGEROUS_PERMISSIONS: bigint = toBits([
  "Administrator",
  "ManageGuild",
  "ManageRoles",
  "ManageChannels",
  "ManageWebhooks",
  "BanMembers",
  "KickMembers",
  "ModerateMembers",
  "MentionEveryone",
]);
