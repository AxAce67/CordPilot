import { t } from "../i18n";
import { lockdowns } from "@cordpilot/db";
import { and, eq } from "drizzle-orm";
import { PermissionFlagsBits as P, Routes, type APIChannel } from "discord-api-types/v10";
import type { Ctx } from "../access";
import type { Plan, Step } from "../plan/types";
import type { Snapshot } from "../snapshot";
import { stableStringify } from "../util";

type Bits = { allow: string; deny: string };
export type Lock = { op: "lockdown"; channelId: string; unlock: boolean; original: Bits | null };
const sent = P.SendMessages | P.SendMessagesInThreads | P.CreatePublicThreads | P.CreatePrivateThreads;
export function blocked(bits: Bits | null) {
  return { allow: String(BigInt(bits?.allow ?? 0) & ~sent), deny: String(BigInt(bits?.deny ?? 0) | sent) };
}
function overwrite(rows: (Bits & { id: string })[], guild: string) {
  const row = rows.find((r) => r.id === guild);
  return row ? { allow: row.allow, deny: row.deny } : null;
}
export function locks(ctx: Ctx, id: string) {
  return ctx.db.select().from(lockdowns).where(eq(lockdowns.guildId, id));
}
export async function planLocks(ctx: Ctx, snap: Snapshot, plan: Plan, channels: string[], unlock: boolean) {
  const saved = await locks(ctx, snap.guild.id);
  for (const channelId of channels) {
    const c = snap.channels.find((c) => c.id === channelId && [0, 5].includes(c.type));
    const entry = saved.find((x) => x.channelId === channelId);
    if (!c || !!entry !== unlock) {
      plan.issues.push({
        level: "error",
        message: t("Check whether the channel is locked: {channel}", { channel: channelId }),
      });
      continue;
    }
    const original = entry ? entry.original : overwrite(c.overwrites, snap.guild.id);
    if (c.overwrites.some((o) => o.id !== snap.guild.id && BigInt(o.allow) & sent))
      plan.issues.push({
        level: "warning",
        message: t("{name}: separate permissions to post are kept", { name: "#" + c.name }),
      });
    plan.steps.push({ op: "lockdown", channelId, unlock, original });
  }
}
export async function applyLock(ctx: Ctx, guildId: string, step: Extract<Step, { op: "lockdown" }>) {
  const { original, channelId, unlock } = step;
  const channel = (await ctx.rest.get(Routes.channel(channelId))) as APIChannel;
  if (!("guild_id" in channel) || channel.guild_id !== guildId || !("permission_overwrites" in channel))
    throw Error(t("The channel could not be checked"));
  const now = overwrite(channel.permission_overwrites ?? [], guildId);
  const locked = blocked(original);
  const equals = (bits: Bits | null) => stableStringify(now) === stableStringify(bits);
  if (!equals(original) && !(unlock && equals(locked)))
    throw Error(t("The permissions changed, so overwriting was stopped"));
  const path = Routes.channelPermission(channelId, guildId);
  if (!unlock) {
    await ctx.db.insert(lockdowns).values({ guildId, channelId, original });
    try {
      await ctx.rest.put(path, { body: { type: 0, ...locked }, reason: "CordPilot lockdown" });
    } catch (e) {
      await ctx.db.delete(lockdowns).where(and(eq(lockdowns.guildId, guildId), eq(lockdowns.channelId, channelId)));
      throw e;
    }
    return;
  }
  if (!equals(original)) {
    if (original) await ctx.rest.put(path, { body: { type: 0, ...original }, reason: "CordPilot restore" });
    else await ctx.rest.delete(path, { reason: "CordPilot restore" });
  }
  await ctx.db.delete(lockdowns).where(and(eq(lockdowns.guildId, guildId), eq(lockdowns.channelId, channelId)));
}
