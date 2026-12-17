import { t, type Key } from "../i18n";
import { ChannelType } from "discord-api-types/v10";
import { CHANNEL_ATTRS, currentValue } from "../channel-attrs";
import { PERMISSIONS } from "../labels";
import { fromBits } from "../permissions";
import type { ApiBody, ChannelRef, OverwritePlan, ParentRef, Plan, RoleRef, Step } from "../plan";
import { labelOf } from "../plan/describe";
import { CHANNEL_TYPE_TO_KIND, type SnapChannel, type Snapshot } from "../snapshot";
import { hex } from "../util";

export const kindLabel = (type: number) =>
  labelOf(KINDS, type === ChannelType.GuildCategory ? "category" : (CHANNEL_TYPE_TO_KIND[type] ?? String(type)));
export const perms = (bits: string) =>
  fromBits(bits)
    .map((name) => t(PERMISSIONS[name]))
    .join(", ") || t("none");
export const shown = (v: unknown) =>
  v === null || v === undefined || v === "" ? t("none") : typeof v === "boolean" ? t(v ? "on" : "off") : String(v);

const KINDS: Record<string, Key> = {
  category: "category",
  text: "text channel",
  voice: "voice channel",
  announcement: "announcement channel",
  forum: "forum channel",
  stage: "stage channel",
};
const FIELDS: Record<string, Key> = {
  name: "Name",
  description: "Description",
  scheduled_start_time: "Start",
  scheduled_end_time: "End",
  tags: "Tags",
  volume: "Volume",
  emoji_name: "Emoji",
  archived: "Archived",
  locked: "Locked",
  rate_limit_per_user: "Slowmode (seconds)",
  auto_archive_duration: "Thread auto-archive (minutes)",
  keyword_filter: "Blocked words",
  regex_patterns: "Blocked patterns",
  presets: "Word lists",
  allow_list: "Allowed words",
  mention_total_limit: "Mention limit",
  mention_raid_protection_enabled: "Mention raid protection",
};
export const fieldLine = (key: string, v: unknown) =>
  `      ${labelOf(FIELDS, key)}: ${Array.isArray(v) ? v.join(", ") : shown(v)}`;

export const SYSTEM_MESSAGE_LABELS: Record<string, Key> = {
  join: "Joins",
  boost: "Boosts",
  setupTips: "Setup tips",
  joinReplies: "Sticker replies to joins",
};
export const FEATURE_LABELS: Record<string, Key> = { COMMUNITY: "Community", INVITES_DISABLED: "Pause invites" };

export function createNamer(plan: Plan, snap: Snapshot) {
  const roleNames = new Map(snap.roles.map((r) => [r.id, r.name]));
  const channelNames = new Map(snap.channels.map((c) => [c.id, c.name]));
  for (const s of plan.steps) if (s.op === "create_channel") channelNames.set(`new:${s.ref}`, s.name);

  const roleName = (r: RoleRef) => (r.kind === "newRole" ? r.name : (roleNames.get(r.id) ?? r.id));
  const channelName = (c: ChannelRef) => channelNames.get(c.kind === "existing" ? c.id : `new:${c.ref}`) ?? "?";
  const parentName = (p: ParentRef) => (p === null ? t("(no category)") : channelName(p));

  const overwriteLines = (list: OverwritePlan[]) =>
    list.length === 0
      ? [`      ${t("(none)")}`]
      : list.map((o) => {
          const who = o.target.kind === "member" ? `member:${o.target.id}` : roleName(o.target);
          const parts = [];
          if (o.allow !== "0") parts.push(t("allow: {permissions}", { permissions: perms(o.allow) }));
          if (o.deny !== "0") parts.push(t("deny: {permissions}", { permissions: perms(o.deny) }));
          return `      ${who} → ${parts.join(" / ")}`;
        });

  const because = (reason?: string) => (reason ? [`      ${t("Reason: {reason}", { reason })}`] : []);

  const roleBodyLines = (body: ApiBody, old?: Snapshot["roles"][number]) => {
    const out: string[] = [];
    if (body.name !== undefined)
      out.push(`      ${t("Name: {before}{name}", { before: old ? `${old.name} → ` : "", name: body.name })}`);
    if (body.color !== undefined)
      out.push(
        `      ${t("Color: {before}{color}", { before: old ? `${hex(old.color)} → ` : "", color: hex(body.color as number) })}`,
      );
    if (body.hoist !== undefined) out.push(`      ${t("Shown separately: {value}", { value: shown(body.hoist) })}`);
    if (body.mentionable !== undefined)
      out.push(`      ${t("Mentionable: {value}", { value: shown(body.mentionable) })}`);
    if (body.unicode_emoji !== undefined)
      out.push(`      ${t("Icon: {icon}", { icon: body.unicode_emoji ?? t("none") })}`);
    if (body.permissions === undefined) return out;
    if (!old) {
      out.push(`      ${t("Permissions: {permissions}", { permissions: perms(body.permissions as string) })}`);
      return out;
    }
    const before = BigInt(old.permissions);
    const after = BigInt(String(body.permissions));
    if (after & ~before)
      out.push(`      ${t("Add permissions {permissions}", { permissions: perms(String(after & ~before)) })}`);
    if (before & ~after)
      out.push(`      ${t("Remove permissions {permissions}", { permissions: perms(String(before & ~after)) })}`);
    return out;
  };

  const channelBodyLines = (body: ApiBody, old?: SnapChannel) => {
    const out: string[] = [];
    if (body.name !== undefined)
      out.push(`      ${t("Name: {before}{name}", { before: old ? `${old.name} → ` : "", name: body.name })}`);
    if (body.type !== undefined) out.push(`      ${t("Type: {type}", { type: kindLabel(body.type as number) })}`);
    for (const attr of CHANNEL_ATTRS) {
      if (!(attr.api in body)) continue;
      const v = currentValue(attr, { [attr.api]: body[attr.api] });
      const after = Array.isArray(v) ? v.map((tag: { name: string }) => tag.name).join(", ") || t("none") : shown(v);
      const before = old ? currentValue(attr, old.raw) : undefined;
      const prefix = before === undefined || Array.isArray(before) ? "" : `${shown(before)} → `;
      out.push(`      ${t(attr.label)}: ${prefix}${after}`);
    }
    return out;
  };

  return {
    plan,
    snap,
    roleNames,
    channelNames,
    roleName,
    channelName,
    parentName,
    overwriteLines,
    because,
    roleBodyLines,
    channelBodyLines,
  };
}

export type Namer = ReturnType<typeof createNamer>;
export type Formatters<K extends Step["op"]> = { [P in K]: (n: Namer, s: Step & { op: P }) => string[] };
