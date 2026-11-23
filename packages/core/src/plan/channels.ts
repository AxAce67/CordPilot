import { ChannelType } from "discord-api-types/v10";
import { CHANNEL_KIND_TO_TYPE, type SnapChannel } from "../snapshot";
import type { CategorySpec, ChannelSpec } from "../spec";
import type { PlanContext } from "./context";
import { buildOverwrites, overwritesEqual } from "./overwrites";
import type { ChannelFields, ParentRef, Step } from "./types";

const TEXT_LIKE = new Set<number>([ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum]);

// Mirrors Discord's own normalization of text-like channel names.
export function normalizeChannelName(name: string, type: number): string {
  const trimmed = name.trim();
  return TEXT_LIKE.has(type) ? trimmed.toLowerCase().replace(/\s+/g, "-") : trimmed;
}

interface PendingChannel {
  spec: ChannelSpec;
  type: number;
  name: string;
  parent: ParentRef;
  label: string;
  match?: SnapChannel;
}

function toPending(spec: ChannelSpec, parent: ParentRef, category: string | null): PendingChannel {
  const type = CHANNEL_KIND_TO_TYPE[spec.type];
  const name = normalizeChannelName(spec.name, type);
  return { spec, type, name, parent, label: `チャンネル「${category ? `${category} / ` : ""}${name}」` };
}

export function planChannels(ctx: PlanContext, categories: CategorySpec[], channels: ChannelSpec[]) {
  const categoryCreates: Step[] = [];
  const categoryUpdates: Step[] = [];
  const creates: Step[] = [];
  const updates: Step[] = [];
  const pending: PendingChannel[] = [];
  const newCategories = new Set<string>();

  for (const cat of categories) {
    const label = `カテゴリ「${cat.name}」`;
    const existing = ctx.unique(
      ctx.snap.channels.filter((c) => c.type === ChannelType.GuildCategory && (cat.id ? c.id === cat.id : c.name === cat.name)),
      label,
    );
    if (existing === null) continue;
    if (cat.id && !existing) {
      ctx.error(`${label}（ID ${cat.id}）が見つかりません`);
      continue;
    }
    if (existing ? ctx.claimedChannels.has(existing.id) : newCategories.has(cat.name)) {
      ctx.error(`${label}が重複して定義されています`);
      continue;
    }

    let parent: ParentRef;
    if (!existing) {
      newCategories.add(cat.name);
      categoryCreates.push({
        op: "create_channel",
        name: cat.name,
        type: ChannelType.GuildCategory,
        parent: null,
        ...(cat.overwrites ? { overwrites: buildOverwrites(ctx, cat.overwrites, undefined, label) } : {}),
      });
      parent = { kind: "new", name: cat.name };
    } else {
      ctx.claimedChannels.add(existing.id);
      const changes: ChannelFields & { name?: string } = {};
      if (existing.name !== cat.name) changes.name = cat.name;
      if (cat.overwrites) {
        const ow = buildOverwrites(ctx, cat.overwrites, existing, label);
        if (!overwritesEqual(ow, existing)) changes.overwrites = ow;
      }
      if (Object.keys(changes).length > 0)
        categoryUpdates.push({ op: "update_channel", channelId: existing.id, name: existing.name, type: existing.type, changes });
      parent = { kind: "existing", id: existing.id };
    }
    pending.push(...cat.channels.map((ch) => toPending(ch, parent, cat.name)));
  }
  pending.push(...channels.map((ch) => toPending(ch, null, null)));

  for (const p of matchChannels(ctx, pending)) {
    const fields: ChannelFields = {};
    if (p.spec.topic !== undefined) {
      if (TEXT_LIKE.has(p.type)) fields.topic = p.spec.topic;
      else ctx.warn(`${p.label}: この種類のチャンネルにはトピックを設定できないため無視します`);
    }
    if (p.spec.nsfw !== undefined) fields.nsfw = p.spec.nsfw;
    if (p.spec.slowmode !== undefined) fields.rateLimitPerUser = p.spec.slowmode;
    const ow = p.spec.overwrites && buildOverwrites(ctx, p.spec.overwrites, p.match, p.label);

    const cur = p.match;
    if (!cur) {
      creates.push({ op: "create_channel", name: p.name, type: p.type, parent: p.parent, ...fields, ...(ow ? { overwrites: ow } : {}) });
      continue;
    }
    const changes: ChannelFields & { parent?: ParentRef; name?: string } = {};
    if (cur.name !== p.name) changes.name = p.name;
    const wantParentId = p.parent === null ? null : p.parent.kind === "existing" ? p.parent.id : undefined;
    if (wantParentId !== cur.parentId) changes.parent = p.parent;
    if (fields.topic !== undefined && fields.topic !== (cur.topic ?? "")) changes.topic = fields.topic;
    if (fields.nsfw !== undefined && fields.nsfw !== (cur.nsfw ?? false)) changes.nsfw = fields.nsfw;
    if (fields.rateLimitPerUser !== undefined && fields.rateLimitPerUser !== (cur.rateLimitPerUser ?? 0))
      changes.rateLimitPerUser = fields.rateLimitPerUser;
    if (ow && !overwritesEqual(ow, cur)) changes.overwrites = ow;
    if (Object.keys(changes).length > 0)
      updates.push({ op: "update_channel", channelId: cur.id, name: cur.name, type: cur.type, changes });
  }

  return { categoryCreates, categoryUpdates, creates, updates };
}

function matchChannels(ctx: PlanContext, pending: PendingChannel[]): PendingChannel[] {
  const { snap, claimedChannels: claimed } = ctx;
  const seen = new Set<string>();
  const valid: PendingChannel[] = [];

  for (const p of pending) {
    const key = p.spec.id ?? `${p.label}/${p.type}`;
    if (seen.has(key)) {
      ctx.error(`${p.label}が重複して定義されています`);
      continue;
    }
    seen.add(key);
    if (p.spec.id) {
      const found = snap.channels.find((c) => c.id === p.spec.id);
      if (!found) {
        ctx.error(`${p.label}（ID ${p.spec.id}）が見つかりません`);
        continue;
      }
      if (found.type !== p.type) {
        ctx.error(`${p.label}: 既存チャンネルの種類は変更できません`);
        continue;
      }
      p.match = found;
      claimed.add(found.id);
    }
    valid.push(p);
  }

  const sameKind = (c: SnapChannel, p: PendingChannel) => c.type === p.type && c.name === p.name && !claimed.has(c.id);

  const resolved = valid.filter((p) => {
    if (p.match || p.parent?.kind === "new") return true;
    const parentId = p.parent?.id ?? null;
    const m = ctx.unique(snap.channels.filter((c) => sameKind(c, p) && c.parentId === parentId), p.label);
    if (m === null) return false;
    if (m) {
      p.match = m;
      claimed.add(m.id);
    }
    return true;
  });

  for (const p of resolved) {
    if (p.match) continue;
    const candidates = snap.channels.filter((c) => sameKind(c, p));
    if (candidates.length === 1) {
      p.match = candidates[0];
      claimed.add(candidates[0]!.id);
    }
  }
  return resolved;
}
