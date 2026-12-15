import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { backups as b, guilds } from "@cordpilot/db";
import { AccessDenied, loadAccess, loadSnapshot, requireAdmin, type Ctx, type Actor } from "../access";
import { fetchSnapshot, type Snapshot } from "../snapshot";
import { exportSpec } from "../spec-export";
import { readAutomation } from "./config";
import type { Automation } from "./schema";
function structure(snap: Snapshot) {
  const { roles = [], categories = [], channels = [] } = exportSpec(snap);
  return { roles, categories, channels };
}
export function backupSlot(schedule: Automation["schedule"], now: Date) {
  const day = Math.floor(now.getTime() / 86400000);
  return schedule === "daily" ? "d" + day : schedule === "weekly" ? "w" + Math.floor((day + 3) / 7) : null;
}
async function store(ctx: Ctx, snap: Snapshot, slot: string, keep: number) {
  const guild = snap.guild.id,
    spec = structure(snap);
  await ctx.db.transaction(async (db) => {
    await db.execute(sql`select pg_advisory_xact_lock(hashtext(${guild}), 19)`);
    await db.insert(guilds).values({ id: guild, name: snap.guild.name }).onConflictDoNothing();
    await db.insert(b).values({ guild, slot, spec }).onConflictDoNothing();
    const old = db
      .select({ id: b.id })
      .from(b)
      .where(eq(b.guild, guild))
      .orderBy(desc(b.created), desc(b.id))
      .offset(keep);
    await db.delete(b).where(and(eq(b.guild, guild), inArray(b.id, old)));
  });
}
export async function scheduledBackup(ctx: Ctx, guild: string, config: Automation, now: Date) {
  const slot = backupSlot(config.schedule, now);
  if (
    !slot ||
    (await ctx.db.query.backups.findFirst({ columns: { id: true }, where: and(eq(b.guild, guild), eq(b.slot, slot)) }))
  )
    return;
  await store(ctx, await fetchSnapshot(ctx.rest, guild), slot, config.keep);
}
export async function backupList(ctx: Ctx, actor: Actor, guild: string, create = false) {
  if (create) {
    const snap = await loadSnapshot(ctx, actor, guild);
    requireAdmin(snap);
    await store(ctx, snap, randomUUID(), (await readAutomation(ctx, guild)).keep);
  } else requireAdmin(await loadAccess(ctx, actor, guild));
  return ctx.db
    .select({ id: b.id, created: b.created, slot: b.slot })
    .from(b)
    .where(eq(b.guild, guild))
    .orderBy(desc(b.created));
}
export async function backupDetail(ctx: Ctx, actor: Actor, guild: string, id: string) {
  requireAdmin(await loadAccess(ctx, actor, guild));
  const found = await ctx.db.query.backups.findFirst({ where: and(eq(b.guild, guild), eq(b.id, id)) });
  if (!found) throw new AccessDenied();
  return found.spec as ReturnType<typeof structure>;
}
