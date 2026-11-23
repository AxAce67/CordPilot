import { ChannelType } from "discord-api-types/v10";
import { fromBits } from "./permissions";
import type { OverwritePlan, ParentRef, Plan, RoleFields, Step } from "./plan";
import { CHANNEL_TYPE_TO_KIND, type SnapOverwrite, type Snapshot } from "./snapshot";
import type { ChannelSpec, OverwriteSpec, ServerSpecInput } from "./spec";

const kindLabel = (type: number) =>
  type === ChannelType.GuildCategory ? "カテゴリ" : `#${CHANNEL_TYPE_TO_KIND[type] ?? type}`;

export function formatPlan(plan: Plan, snap: Snapshot): string {
  const roleName = new Map(snap.roles.map((r) => [r.id, r.name]));
  const chName = new Map(snap.channels.map((c) => [c.id, c.name]));

  const target = (o: OverwritePlan) =>
    o.target.kind === "newRole"
      ? o.target.name
      : o.target.kind === "member"
        ? `member:${o.target.id}`
        : (roleName.get(o.target.id) ?? o.target.id);
  const perms = (bits: string) => fromBits(bits).join(", ") || "なし";
  const ows = (list: OverwritePlan[]) =>
    list.map((o) => {
      const parts = [];
      if (o.allow !== "0") parts.push(`許可: ${perms(o.allow)}`);
      if (o.deny !== "0") parts.push(`拒否: ${perms(o.deny)}`);
      return `      ${target(o)} → ${parts.join(" / ")}`;
    });
  const parent = (p: ParentRef) =>
    p === null ? "（カテゴリなし）" : p.kind === "new" ? p.name : (chName.get(p.id) ?? p.id);
  const roleFields = (f: RoleFields) => {
    const out: string[] = [];
    if (f.color !== undefined) out.push(`      色: #${f.color.toString(16).padStart(6, "0")}`);
    if (f.hoist !== undefined) out.push(`      別表示: ${f.hoist}`);
    if (f.mentionable !== undefined) out.push(`      メンション可: ${f.mentionable}`);
    if (f.permissions !== undefined) out.push(`      権限: ${perms(f.permissions)}`);
    return out;
  };

  const line = (s: Step): string[] => {
    switch (s.op) {
      case "create_role":
        return [`+ ロール作成「${s.name}」`, ...roleFields(s)];
      case "update_role":
        return [
          `~ ロール変更「${s.name}」`,
          ...(s.changes.name !== undefined ? [`      名前: ${s.name} → ${s.changes.name}`] : []),
          ...roleFields(s.changes),
        ];
      case "delete_role":
        return [`- ロール削除「${s.name}」`];
      case "create_channel": {
        const out = [`+ ${kindLabel(s.type)}作成「${s.name}」` + (s.type === ChannelType.GuildCategory ? "" : ` in ${parent(s.parent)}`)];
        if (s.topic !== undefined) out.push(`      トピック: ${s.topic}`);
        if (s.nsfw !== undefined) out.push(`      NSFW: ${s.nsfw}`);
        if (s.rateLimitPerUser !== undefined) out.push(`      低速モード: ${s.rateLimitPerUser}秒`);
        if (s.overwrites?.length) out.push("    権限上書き:", ...ows(s.overwrites));
        return out;
      }
      case "update_channel": {
        const c = s.changes;
        const out = [`~ ${kindLabel(s.type)}変更「${s.name}」`];
        if (c.name !== undefined) out.push(`      名前: ${s.name} → ${c.name}`);
        if (c.parent !== undefined) out.push(`      移動先: ${parent(c.parent)}`);
        if (c.topic !== undefined) out.push(`      トピック: ${c.topic}`);
        if (c.nsfw !== undefined) out.push(`      NSFW: ${c.nsfw}`);
        if (c.rateLimitPerUser !== undefined) out.push(`      低速モード: ${c.rateLimitPerUser}秒`);
        if (c.overwrites) out.push("    権限上書き（置き換え）:", ...(c.overwrites.length ? ows(c.overwrites) : ["      （なし）"]));
        return out;
      }
      case "delete_channel":
        return [`- ${kindLabel(s.type)}削除「${s.name}」`];
    }
  };

  const out: string[] = [`サーバー: ${snap.guild.name} (${snap.guild.id})`, ""];
  if (plan.steps.length === 0) out.push("変更はありません。");
  else {
    out.push(`変更 ${plan.steps.length}件:`);
    for (const s of plan.steps) out.push(...line(s));
  }
  if (plan.issues.length) {
    out.push("");
    for (const i of plan.issues) out.push(`${i.level === "error" ? "[エラー]" : "[注意]"} ${i.message}`);
  }
  return out.join("\n");
}

export function exportSpec(snap: Snapshot): ServerSpecInput {
  const roleName = new Map(snap.roles.map((r) => [r.id, r.id === snap.guild.id ? "@everyone" : r.name]));
  const toOverwrites = (list: SnapOverwrite[]): OverwriteSpec[] | undefined => {
    const out = list
      .filter((o) => o.type === 0 && roleName.has(o.id))
      .map((o) => ({ target: roleName.get(o.id)!, allow: fromBits(o.allow), deny: fromBits(o.deny) }));
    return out.length ? out : undefined;
  };
  const byPos = <T extends { position: number }>(a: T, b: T) => a.position - b.position;
  const toChannel = (c: Snapshot["channels"][number]): ChannelSpec | undefined => {
    const kind = CHANNEL_TYPE_TO_KIND[c.type];
    if (!kind) return undefined;
    return {
      id: c.id,
      name: c.name,
      type: kind,
      ...(c.topic ? { topic: c.topic } : {}),
      ...(c.nsfw ? { nsfw: true } : {}),
      ...(c.rateLimitPerUser ? { slowmode: c.rateLimitPerUser } : {}),
      ...(toOverwrites(c.overwrites) ? { overwrites: toOverwrites(c.overwrites) } : {}),
    };
  };
  const channels = [...snap.channels].sort(byPos);
  return {
    roles: [...snap.roles]
      .filter((r) => r.id !== snap.guild.id && !r.managed)
      .sort((a, b) => b.position - a.position)
      .map((r) => ({
        id: r.id,
        name: r.name,
        ...(r.color ? { color: `#${r.color.toString(16).padStart(6, "0")}` } : {}),
        ...(r.hoist ? { hoist: true } : {}),
        ...(r.mentionable ? { mentionable: true } : {}),
        permissions: fromBits(r.permissions),
      })),
    categories: channels
      .filter((c) => c.type === ChannelType.GuildCategory)
      .map((cat) => ({
        id: cat.id,
        name: cat.name,
        ...(toOverwrites(cat.overwrites) ? { overwrites: toOverwrites(cat.overwrites) } : {}),
        channels: channels.filter((c) => c.parentId === cat.id).flatMap((c) => toChannel(c) ?? []),
      })),
    channels: channels.filter((c) => c.parentId === null && c.type !== ChannelType.GuildCategory).flatMap((c) => toChannel(c) ?? []),
  };
}
