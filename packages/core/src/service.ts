import { REST } from "@discordjs/rest";
import { operations, type Db } from "@cordpilot/db";
import { Routes, type RESTGetAPICurrentUserGuildsResult } from "discord-api-types/v10";
import { desc, eq } from "drizzle-orm";
import { applyPlan, type ApplyResult } from "./apply";
import { formatPlan } from "./format";
import { buildPlan, hasErrors, type Plan } from "./plan";
import { fetchSnapshot } from "./snapshot";
import { ServerSpecSchema } from "./spec";

export interface Ctx {
  db: Db;
  rest: REST;
}

export interface Actor {
  userId: string | null;
  source: "mcp" | "dashboard" | "slash";
}

export function createRest(token = process.env.DISCORD_TOKEN): REST {
  if (!token) throw new Error("DISCORD_TOKEN が設定されていません");
  return new REST({ version: "10" }).setToken(token);
}

export async function listBotGuilds(rest: REST) {
  const guilds = (await rest.get(Routes.userGuilds())) as RESTGetAPICurrentUserGuildsResult;
  return guilds.map((g) => ({ id: g.id, name: g.name }));
}

const SERVER_SPEC_KIND = "server_spec";

export async function planServerSpec(ctx: Ctx, actor: Actor, guildId: string, specInput: unknown) {
  const spec = ServerSpecSchema.parse(specInput);
  const snap = await fetchSnapshot(ctx.rest, guildId);
  const plan = buildPlan(snap, spec);
  const [op] = await ctx.db
    .insert(operations)
    .values({
      guildId,
      actorUserId: actor.userId,
      source: actor.source,
      kind: SERVER_SPEC_KIND,
      input: spec,
      plan,
      status: plan.steps.length === 0 || hasErrors(plan) ? "superseded" : "planned",
    })
    .returning({ id: operations.id });
  return { operationId: op!.id, plan, preview: formatPlan(plan, snap) };
}

export type ApplyOutcome =
  | { status: "applied"; result: ApplyResult; preview: string }
  | { status: "failed"; result: ApplyResult; preview: string }
  | { status: "rejected"; reason: string; preview?: string };

export async function applyOperation(ctx: Ctx, actor: Actor, operationId: string): Promise<ApplyOutcome> {
  const op = await ctx.db.query.operations.findFirst({ where: eq(operations.id, operationId) });
  if (!op) return { status: "rejected", reason: "操作が見つかりません" };
  if (op.actorUserId !== actor.userId) return { status: "rejected", reason: "この操作を適用する権限がありません" };
  if (op.status !== "planned") return { status: "rejected", reason: `この操作は適用できる状態ではありません (status: ${op.status})` };

  const spec = ServerSpecSchema.parse(op.input);
  const snap = await fetchSnapshot(ctx.rest, op.guildId);
  const fresh = buildPlan(snap, spec);
  const preview = formatPlan(fresh, snap);

  // jsonb reorders object keys, so compare key-order-independently.
  if (stableStringify(fresh.steps) !== stableStringify((op.plan as Plan).steps)) {
    await ctx.db.update(operations).set({ status: "superseded" }).where(eq(operations.id, op.id));
    return {
      status: "rejected",
      reason: "プレビュー後にサーバーの状態が変わったため中止しました。もう一度planしてください",
      preview,
    };
  }
  if (hasErrors(fresh)) return { status: "rejected", reason: "エラーがあるため適用できません", preview };

  const result = await applyPlan(ctx.rest, fresh, { reason: `CordPilot operation ${op.id}` });
  await ctx.db
    .update(operations)
    .set({
      status: result.ok ? "applied" : "failed",
      result,
      error: result.results.find((r) => !r.ok)?.error ?? null,
      appliedAt: new Date(),
    })
    .where(eq(operations.id, op.id));
  return { status: result.ok ? "applied" : "failed", result, preview };
}

export async function listOperations(ctx: Ctx, guildId: string, limit = 20) {
  return ctx.db
    .select({
      id: operations.id,
      kind: operations.kind,
      source: operations.source,
      status: operations.status,
      error: operations.error,
      createdAt: operations.createdAt,
      appliedAt: operations.appliedAt,
    })
    .from(operations)
    .where(eq(operations.guildId, guildId))
    .orderBy(desc(operations.createdAt))
    .limit(limit);
}

export function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v,
  );
}
