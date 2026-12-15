import { ChannelType } from "discord-api-types/v10";
import { CHANNEL_ATTRS, currentValue } from "../channel-attrs";
import { fromBits } from "../permissions";
import type { ApiBody, ChannelRef, OverwritePlan, ParentRef, Plan, RoleRef, Step } from "../plan";
import { CHANNEL_TYPE_TO_KIND, type SnapChannel, type Snapshot } from "../snapshot";
import { hex } from "../util";

export const kindLabel = (type: number) =>
  type === ChannelType.GuildCategory ? "カテゴリ" : `#${CHANNEL_TYPE_TO_KIND[type] ?? type}`;
export const perms = (bits: string) => fromBits(bits).join(", ") || "なし";

export const SYSTEM_MESSAGE_LABELS: Record<string, string> = {
  join: "参加",
  boost: "ブースト",
  setupTips: "セットアップのヒント",
  joinReplies: "参加へのスタンプ返信",
};
export const FEATURE_LABELS: Record<string, string> = { COMMUNITY: "コミュニティ", INVITES_DISABLED: "招待の一時停止" };

export function createNamer(plan: Plan, snap: Snapshot) {
  const roleNames = new Map(snap.roles.map((r) => [r.id, r.name]));
  const channelNames = new Map(snap.channels.map((c) => [c.id, c.name]));
  for (const s of plan.steps) if (s.op === "create_channel") channelNames.set(`new:${s.ref}`, s.name);

  const roleName = (r: RoleRef) => (r.kind === "newRole" ? r.name : (roleNames.get(r.id) ?? r.id));
  const channelName = (c: ChannelRef) => channelNames.get(c.kind === "existing" ? c.id : `new:${c.ref}`) ?? "?";
  const parentName = (p: ParentRef) => (p === null ? "（カテゴリなし）" : channelName(p));

  const overwriteLines = (list: OverwritePlan[]) =>
    list.length === 0
      ? ["      （なし）"]
      : list.map((o) => {
          const who = o.target.kind === "member" ? `member:${o.target.id}` : roleName(o.target);
          const parts = [];
          if (o.allow !== "0") parts.push(`許可: ${perms(o.allow)}`);
          if (o.deny !== "0") parts.push(`拒否: ${perms(o.deny)}`);
          return `      ${who} → ${parts.join(" / ")}`;
        });

  const because = (reason?: string) => (reason ? [`      理由: ${reason}`] : []);

  const roleBodyLines = (body: ApiBody, old?: Snapshot["roles"][number]) => {
    const out: string[] = [];
    if (body.name !== undefined) out.push(`      名前: ${old ? `${old.name} → ` : ""}${body.name}`);
    if (body.color !== undefined)
      out.push(`      色: ${old ? `${hex(old.color)} → ` : ""}${hex(body.color as number)}`);
    if (body.hoist !== undefined) out.push(`      別表示: ${body.hoist}`);
    if (body.mentionable !== undefined) out.push(`      メンション可: ${body.mentionable}`);
    if (body.unicode_emoji !== undefined) out.push(`      アイコン: ${body.unicode_emoji ?? "なし"}`);
    if (body.permissions === undefined) return out;
    if (!old) {
      out.push(`      権限: ${perms(body.permissions as string)}`);
      return out;
    }
    const before = BigInt(old.permissions);
    const after = BigInt(String(body.permissions));
    if (after & ~before) out.push(`+ 権限 ${perms(String(after & ~before))}`);
    if (before & ~after) out.push(`- 権限 ${perms(String(before & ~after))}`);
    return out;
  };

  const channelBodyLines = (body: ApiBody, old?: SnapChannel) => {
    const out: string[] = [];
    if (body.name !== undefined) out.push(`      名前: ${old ? `${old.name} → ` : ""}${body.name}`);
    if (body.type !== undefined) out.push(`      種類: ${CHANNEL_TYPE_TO_KIND[body.type as number]}`);
    for (const attr of CHANNEL_ATTRS) {
      if (!(attr.api in body)) continue;
      const v = currentValue(attr, { [attr.api]: body[attr.api] });
      const shown = Array.isArray(v)
        ? v.map((t: { name: string }) => t.name).join(", ") || "なし"
        : v === null
          ? "なし"
          : String(v);
      const before = old ? currentValue(attr, old.raw) : undefined;
      const prefix = before === undefined || Array.isArray(before) ? "" : `${String(before ?? "なし")} → `;
      out.push(`      ${attr.label}: ${prefix}${shown}`);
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
