import { t } from "../i18n";
import type { REST } from "@discordjs/rest";
import { Routes, type APIChannel, type APIRole } from "discord-api-types/v10";
import { changedWindow } from "../plan/order";
import type { ChannelRef, OverwritePlan, ParentRef, Plan, RoleRef, Step } from "../plan";
import { compareRoles } from "../snapshot";

export type StepOutput = { id?: string; output?: string } | undefined;
export type StepResult = { index: number; ok: boolean; id?: string; output?: string; error?: string };

/** Steps that need the database besides Discord. */
export type FeatureStep = Extract<
  Step,
  {
    op:
      | "create_giveaway"
      | "end_giveaway"
      | "reroll_giveaway"
      | "delete_giveaway"
      | "create_poll"
      | "set_level"
      | "delete_levels";
  }
>;

export interface ApplyOptions {
  reason?: string;
  notifyUserId?: string | null;
  onProgress?: (results: StepResult[]) => Promise<void>;
  lockdown?: (step: Extract<Step, { op: "lockdown" }>) => Promise<void>;
  publish?: () => Promise<{ id?: string; output: string }>;
  saveCase?: (step: Extract<Step, { op: "staff_case" }>) => Promise<void>;
  assignTicket?: (step: Extract<Step, { op: "assign_ticket" }>) => Promise<unknown>;
  reviewMember?: (step: Extract<Step, { op: "review_member" }>) => Promise<void>;
  runFeature?: (step: FeatureStep) => Promise<StepOutput | void>;
  writeModuleConfig?: (module: string, config: unknown) => Promise<void>;
}

export const IMAGE_RULES = {
  icon: { maxBytes: 10 * 1024 * 1024, formats: ["png", "jpeg", "gif", "webp"] },
  banner: { maxBytes: 10 * 1024 * 1024, formats: ["png", "jpeg", "gif", "webp"] },
  splash: { maxBytes: 10 * 1024 * 1024, formats: ["png", "jpeg", "webp"] },
  event: { maxBytes: 10 * 1024 * 1024, formats: ["png", "jpeg", "gif", "webp"] },
  emoji: { maxBytes: 256 * 1024, formats: ["png", "jpeg", "gif", "webp"] },
  sticker: { maxBytes: 512 * 1024, formats: ["png", "gif"] },
  sound: { maxBytes: 512 * 1024, formats: ["mp3", "ogg"] },
} as const;

export function createApplier(rest: REST, plan: Plan, opts: ApplyOptions) {
  const g = plan.guildId;
  const reason = opts.reason;
  const newRoles = new Map<string, string>();
  const newChannels = new Map<string, string>();
  const postedPanels = new Map<string, string>();

  const roleId = (r: RoleRef) => {
    if (r.kind === "role") return r.id;
    const id = newRoles.get(r.name);
    if (!id) throw new Error(t('The role "{name}" was not created', { name: r.name }));
    return id;
  };
  const channelId = (c: ChannelRef) => {
    if (c.kind === "existing") return c.id;
    const id = newChannels.get(c.ref);
    if (!id) throw new Error(t("The channel {ref} was not created", { ref: c.ref }));
    return id;
  };
  const parentId = (p: ParentRef) => (p === null ? null : channelId(p));
  const overwrites = (list: OverwritePlan[]) =>
    list.map((o) => ({
      id: o.target.kind === "member" ? o.target.id : roleId(o.target),
      type: o.target.kind === "member" ? 1 : 0,
      allow: o.allow,
      deny: o.deny,
    }));

  const sortedRoles = async () =>
    ((await rest.get(Routes.guildRoles(g))) as APIRole[]).filter((r) => r.id !== g).sort((a, b) => compareRoles(b, a));

  // Discord sets the given positions, sorts by (position, older first) and renumbers all roles 1..n.
  // A no-op update first removes ties and gaps, so the changed tail can then be numbered n..1 exactly.
  const reorderRoles = async (order: RoleRef[]) => {
    const desired = order.map(roleId);
    let roles = await sortedRoles();
    if (
      roles
        .map((r) => r.id)
        .sort()
        .join() !== [...desired].sort().join()
    )
      throw new Error(t("The roles changed, so reordering was stopped"));
    if (roles.some((r, i) => r.position !== roles.length - i)) {
      const lowest = roles.at(-1)!;
      await rest.patch(Routes.guildRoles(g), { reason, body: [{ id: lowest.id, position: lowest.position }] });
      roles = await sortedRoles();
    }
    const window = changedWindow(
      desired,
      roles.map((r) => r.id),
    );
    if (!window) return;
    const tail = desired.slice(window[0]);
    await rest.patch(Routes.guildRoles(g), { reason, body: tail.map((id, i) => ({ id, position: tail.length - i })) });
  };

  const sendDm = async (userId: string, content: string) => {
    const dm = (await rest.post(Routes.userChannels(), { body: { recipient_id: userId } })) as APIChannel;
    await rest.post(Routes.channelMessages(dm.id), { body: { content } });
  };

  return {
    rest,
    g,
    reason,
    opts,
    newRoles,
    newChannels,
    postedPanels,
    roleId,
    channelId,
    parentId,
    overwrites,
    reorderRoles,
    sendDm,
  };
}

export type Applier = ReturnType<typeof createApplier> & { why: string | undefined };
export type Handlers<K extends Step["op"]> = {
  [P in K]: (a: Applier, step: Step & { op: P }) => Promise<StepOutput | void>;
};
