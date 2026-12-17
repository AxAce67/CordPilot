import { invalid } from "./http";
import {
  approvalModes,
  EventActionSchema,
  FunActionSchema,
  levelsChange,
  levelsPage,
  listGiveaways,
  listPolls,
  planLevels,
  listEvents,
  listEventUsers,
  serverStats,
  planAutomation,
  automationPage,
  automationChange,
  backupList,
  backupDetail,
  verifyWeb,
  reviews,
  decideMember,
  planStaff,
  staffChange,
  categories,
  memberProfile,
  memberDirectory,
  IntentRequired,
  activityPage,
  planSecurity,
  securityChange,
  securityOverview,
  planPublication,
  MessageSchema,
  publicationHistory,
  stopPublication,
  findMembers,
  PermissionNameSchema,
  planChannelCopy,
  planChannelAccess,
  moderationLog,
  CommunitySchema,
  ServerSpecSchema,
  management,
  channelView,
  comparePermissions,
  planAssignment,
  planCommunity,
  planMemberActions,
  planServerActions,
  planServerSpec,
  getTicketStats,
  AccessDenied,
  decideApproval,
  getOperation,
  operationOverview,
  listTickets,
  getTicketsConfig,
  planTicketsSetup,
  TicketsConfigSchema,
  revertOperation,
  setApprovalMode,
  startApply,
  discardOperation,
  type Actor,
  type Ctx,
} from "@cordpilot/core";
import { Hono } from "hono";
import { z } from "zod";

type Env = { Variables: { actor: Actor } };
const pageOf = (s?: string) => z.coerce.number().int().min(1).max(100000).catch(1).parse(s);
const modeSchema = z.object({ mode: z.enum(approvalModes) });

const snowflake = z.string().regex(/^\d{17,20}$/);
const reason = z.string().trim().min(1).max(400);
const change = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("copy_channel"),
    value: z.strictObject({
      channel: snowflake,
      name: z.string().trim().min(1).max(100),
      topic: z.string().max(1024).optional(),
    }),
  }),
  z.object({ kind: z.literal("automation"), value: automationChange }),
  z.object({ kind: z.literal("event"), value: EventActionSchema }),
  z.object({ kind: z.literal("fun"), value: FunActionSchema }),
  z.object({ kind: z.literal("levels"), value: levelsChange }),
  z.object({ kind: z.literal("staff"), value: staffChange }),
  z.object({
    kind: z.literal("member"),
    value: z.discriminatedUnion("action", [
      z.object({
        action: z.enum(["add_roles", "remove_roles"]),
        user: snowflake,
        roles: z.array(snowflake).min(1).max(25),
        reason,
      }),
      z.object({ action: z.enum(["ban", "kick"]), user: snowflake, reason }),
    ]),
  }),
  z.object({ kind: z.literal("security"), value: securityChange }),
  z.object({
    kind: z.literal("access"),
    value: z.object({
      channel: snowflake,
      role: snowflake,
      allow: z.array(PermissionNameSchema),
      deny: z.array(PermissionNameSchema),
    }),
  }),
  z.object({
    kind: z.literal("structure"),
    value: ServerSpecSchema.pick({ roles: true, categories: true, channels: true, automod: true }).strict(),
  }),
  z.object({ kind: z.literal("community"), value: z.object({ config: CommunitySchema, previous: CommunitySchema }) }),
  z.object({
    kind: z.literal("assignment"),
    value: z.object({ number: z.number().int().positive(), claim: z.boolean() }),
  }),
  z.object({ kind: z.literal("warning"), value: z.object({ channel: snowflake, user: snowflake, reason }) }),
  z.object({
    kind: z.literal("timeout"),
    value: z.union([
      z.object({ action: z.literal("timeout"), user: snowflake, minutes: z.number().int().min(1).max(40320), reason }),
      z.object({ action: z.enum(["remove_timeout", "unban"]), user: snowflake, reason }),
    ]),
  }),
]);

export function dashboard(core: Ctx, origin: string) {
  const routes = new Hono<Env>();
  routes.use("/:id/*", async (c, next) => {
    if (!/^\d{1,20}$/.test(c.req.param("id")) || !c.get("actor").userId) throw new AccessDenied("invalid guild");
    if (c.req.method !== "GET" && c.req.header("origin") !== origin) throw new AccessDenied("invalid origin");

    await next();
  });

  automation(routes, core);
  admissions(routes, core, origin);
  managementRoutes(routes, core);
  messages(routes, core);
  plans(routes, core);
  tickets(routes, core);
  operations(routes, core);
  return routes;
}

function automation(routes: Hono<Env>, core: Ctx) {
  routes.get("/:id/automation", async (c) => c.json(await automationPage(core, c.get("actor"), c.req.param("id"))));
  routes.get("/:id/backups", async (c) => c.json(await backupList(core, c.get("actor"), c.req.param("id"))));
  routes.post("/:id/backups", async (c) => c.json(await backupList(core, c.get("actor"), c.req.param("id"), true)));
  routes.get("/:id/backups/:key", async (c) => {
    const key = z.uuid().safeParse(c.req.param("key"));
    if (!key.success) return invalid(c);
    return c.json(await backupDetail(core, c.get("actor"), c.req.param("id"), key.data));
  });
}

function admissions(routes: Hono<Env>, core: Ctx, origin: string) {
  routes.get("/:id/reviews", async (c) => c.json(await reviews(core, c.get("actor"), c.req.param("id"))));
  routes.post("/:id/reviews", async (c) => {
    const input = z.object({ id: z.uuid(), approve: z.boolean() }).safeParse(await c.req.json().catch(() => null));
    if (!input.success) return invalid(c);
    await decideMember(core, c.get("actor"), c.req.param("id"), input.data.id, input.data.approve);
    return c.json({ ok: true });
  });
  routes.get("/:id/verify", (c) => c.json({ key: process.env.TURNSTILE_SITE_KEY ?? "" }));
  routes.post("/:id/verify", async (c) => {
    const input = z
      .object({ id: z.uuid(), token: z.string().min(1).max(2048) })
      .safeParse(await c.req.json().catch(() => null));
    const secret = process.env.TURNSTILE_SECRET_KEY;
    if (!input.success || !secret) return invalid(c);
    const { id, token } = input.data;
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(8000),
    });
    const data = (await r.json()) as { success?: boolean; hostname?: string; action?: string; cdata?: string };
    if (
      !r.ok ||
      data.success !== true ||
      data.hostname !== new URL(origin).hostname ||
      data.action !== "admission" ||
      data.cdata !== id
    )
      return c.json({ error: "invalid" }, 403);
    await verifyWeb(core, c.req.param("id"), c.get("actor").userId!, id);
    return c.json({ ok: true });
  });
}

function managementRoutes(routes: Hono<Env>, core: Ctx) {
  routes.get("/:id/activity", async (c) => {
    const selected = z.enum(categories).optional().safeParse(c.req.query("category"));
    if (!selected.success) return invalid(c);
    return c.json(await activityPage(core, c.get("actor"), c.req.param("id"), selected.data));
  });
  routes.get("/:id/stats", async (c) => {
    const days = z.enum(["7", "30", "90"]).default("30").safeParse(c.req.query("days"));
    if (!days.success) return invalid(c);
    return c.json(await serverStats(core, c.get("actor"), c.req.param("id"), Number(days.data) as 7 | 30 | 90));
  });
  routes.get("/:id/giveaways", async (c) => {
    const [giveaways, polls] = await Promise.all([
      listGiveaways(core, c.get("actor"), c.req.param("id")),
      listPolls(core, c.get("actor"), c.req.param("id")),
    ]);
    return c.json({ giveaways, polls });
  });
  routes.get("/:id/levels", async (c) => c.json(await levelsPage(core, c.get("actor"), c.req.param("id"))));
  routes.get("/:id/events", async (c) => c.json(await listEvents(core, c.get("actor"), c.req.param("id"))));
  routes.get("/:id/events/:event/users", async (c) => {
    const event = snowflake.safeParse(c.req.param("event"));
    if (!event.success) return invalid(c);
    return c.json(await listEventUsers(core, c.get("actor"), c.req.param("id"), event.data));
  });
  routes.get("/:id/members", async (c) => {
    const q = c.req.query("q")?.trim() || undefined;
    const after = c.req.query("after");
    if ((q && q.length > 32) || (after && !snowflake.safeParse(after).success)) return invalid(c);
    try {
      return c.json(await memberDirectory(core, c.get("actor"), c.req.param("id"), { q, after }));
    } catch (e) {
      if (e instanceof IntentRequired) return c.json({ error: "intent" }, 409);
      throw e;
    }
  });
  routes.get("/:id/members/:user", async (c) => {
    const user = snowflake.safeParse(c.req.param("user"));
    if (!user.success) return invalid(c);
    return c.json(await memberProfile(core, c.get("actor"), c.req.param("id"), user.data));
  });
  routes.get("/:id/security", async (c) =>
    c.json(await securityOverview(core, c.get("actor"), c.req.param("id"), c.req.query("days") === "30" ? 30 : 7)),
  );
  routes.get("/:id/moderation", async (c) => c.json(await moderationLog(core, c.get("actor"), c.req.param("id"))));
  routes.get("/:id/manage", async (c) => c.json(await management(core, c.get("actor"), c.req.param("id"))));
  routes.get("/:id/tickets/stats", async (c) => c.json(await getTicketStats(core, c.get("actor"), c.req.param("id"))));
}

function messages(routes: Hono<Env>, core: Ctx) {
  routes.get("/:id/messages", async (c) => c.json(await publicationHistory(core, c.get("actor"), c.req.param("id"))));
  routes.get("/:id/messages/members", async (c) => {
    const q = c.req.query("q")?.trim();
    if (!q || q.length > 32) return invalid(c);
    return c.json(await findMembers(core, c.get("actor"), c.req.param("id"), q));
  });
  routes.post("/:id/messages", async (c) => {
    const parsed = MessageSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return invalid(c, parsed.error);
    const { operationId } = await planPublication(core, c.get("actor"), c.req.param("id"), parsed.data);
    return c.json({ operationId });
  });
  routes.post("/:id/messages/:job/stop", async (c) => {
    const job = z.uuid().safeParse(c.req.param("job"));
    if (!job.success) return invalid(c);
    return c.json(await stopPublication(core, c.get("actor"), c.req.param("id"), job.data));
  });
  routes.post("/:id/messages/action", async (c) => {
    const input = z
      .object({
        action: z.enum(["pin_message", "unpin_message", "delete_messages"]),
        channel: snowflake,
        messageId: snowflake,
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!input.success) return invalid(c);
    const { action, channel, messageId } = input.data;
    const { operationId } = await planServerActions(core, c.get("actor"), c.req.param("id"), [
      action === "delete_messages" ? { action, channel, messageIds: [messageId] } : input.data,
    ]);
    return c.json({ operationId });
  });
}

function plans(routes: Hono<Env>, core: Ctx) {
  routes.post("/:id/view-as", async (c) => {
    const q = z
      .union([z.strictObject({ role: snowflake }), z.strictObject({ member: snowflake })])
      .safeParse(await c.req.json().catch(() => null));
    if (!q.success) return invalid(c);
    return c.json(await channelView(core, c.get("actor"), c.req.param("id"), q.data));
  });
  routes.post("/:id/inspect", async (c) => {
    const input = z
      .object({
        left: snowflake,
        member: snowflake.optional(),
        role: snowflake.optional(),
        channel: snowflake.optional(),
      })
      .refine((q) => !!q.member !== !!q.role)
      .safeParse(await c.req.json().catch(() => null));
    if (!input.success) return invalid(c);
    return c.json(await comparePermissions(core, c.get("actor"), c.req.param("id"), input.data));
  });
  routes.post("/:id/plan", async (c) => {
    const input = change.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return invalid(c, input.error);
    const request = input.data;
    const actor = c.get("actor"),
      guild = c.req.param("id");
    const plan = async () => {
      switch (request.kind) {
        case "automation":
          return planAutomation(core, actor, guild, request.value);
        case "event":
        case "fun":
          return planServerActions(core, actor, guild, [request.value]);
        case "levels":
          return planLevels(core, actor, guild, request.value);
        case "staff":
          return planStaff(core, actor, guild, request.value);
        case "member":
          return planMemberActions(core, actor, guild, [request.value]);
        case "security":
          return planSecurity(core, actor, guild, request.value);
        case "copy_channel":
          return planChannelCopy(core, actor, guild, request.value);
        case "access":
          return planChannelAccess(core, actor, guild, request.value);
        case "structure":
          return planServerSpec(core, actor, guild, request.value);
        case "community":
          return planCommunity(core, actor, guild, request.value.config, request.value.previous);
        case "assignment":
          return planAssignment(core, actor, guild, request.value);
        case "warning":
          return planServerActions(core, actor, guild, [
            {
              action: "send_message",
              channel: request.value.channel,
              content: "[Warning] <@" + request.value.user + "> " + request.value.reason,
              mentions: false,
            },
          ]);
        case "timeout":
          return planMemberActions(core, actor, guild, [request.value]);
      }
    };
    const { operationId } = await plan();
    return c.json({ operationId });
  });

  routes.get("/:id/operations", async (c) =>
    c.json(
      await operationOverview(
        core,
        c.get("actor"),
        c.req.param("id"),
        pageOf(c.req.query("page")),
        c.req.query("summary") === "1",
      ),
    ),
  );
}

function tickets(routes: Hono<Env>, core: Ctx) {
  routes.get("/:id/tickets/list", async (c) => {
    const status = z.enum(["open", "closed", "all"]).default("open").safeParse(c.req.query("status"));
    if (!status.success) return invalid(c);
    const limit = 20;
    const offset = (pageOf(c.req.query("page")) - 1) * limit;
    const rows = await listTickets(core, c.get("actor"), c.req.param("id"), status.data, limit + 1, offset);
    return c.json({ rows: rows.slice(0, limit), more: rows.length > limit });
  });

  routes.get("/:id/tickets", async (c) => c.json(await getTicketsConfig(core, c.get("actor"), c.req.param("id"))));
  routes.post("/:id/tickets", async (c) => {
    const input = TicketsConfigSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return invalid(c, input.error);
    const result = await planTicketsSetup(core, c.get("actor"), c.req.param("id"), input.data);
    return c.json({ operationId: result.operationId, preview: result.preview });
  });
}

function operations(routes: Hono<Env>, core: Ctx) {
  routes.post("/:id/mode", async (c) => {
    const input = modeSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return invalid(c);
    const actor = c.get("actor");
    const result = await setApprovalMode(core, actor, c.req.param("id"), input.data.mode);
    if (result.applied) return c.json({ status: "applied" });
    const started = await startApply(core, actor, result.operationId);
    return c.json({ ...started, operationId: result.operationId });
  });

  routes.use("/:id/operations/:op/*", async (c, next) => {
    if (!z.uuid().safeParse(c.req.param("op")).success) return invalid(c);
    await next();
  });

  const ref = ({ id, op }: { id: string; op: string }) => ({ guildId: id, id: op });
  routes.get("/:id/operations/:op/detail", async (c) =>
    c.json(await getOperation(core, c.get("actor"), ref(c.req.param()), pageOf(c.req.query("page")))),
  );

  routes.post("/:id/operations/:op/decision", async (c) => {
    const input = z.object({ approve: z.boolean() }).safeParse(await c.req.json().catch(() => null));
    if (!input.success) return invalid(c);
    const result = await decideApproval(
      core,
      c.req.param("op"),
      {
        via: "dashboard",
        actor: c.get("actor"),
        guildId: c.req.param("id"),
      },
      input.data.approve,
    );
    return result.ok ? c.json({ status: result.status }) : c.json({ status: "rejected", reason: result.message });
  });

  routes.post("/:id/operations/:op/revert", async (c) => {
    const result = await revertOperation(core, c.get("actor"), ref(c.req.param()));
    return c.json({ operationId: result.operationId, preview: result.preview, notes: result.notes });
  });
  routes.post("/:id/operations/:op/discard", async (c) => {
    await discardOperation(core, c.get("actor"), ref(c.req.param()));
    return c.json({ status: "discarded" });
  });
  routes.post("/:id/operations/:op/apply", async (c) =>
    c.json(await startApply(core, c.get("actor"), ref(c.req.param()))),
  );
}
