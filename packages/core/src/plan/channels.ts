import { t } from "../i18n";
import { ChannelType } from "discord-api-types/v10";
import { CHANNEL_ATTRS, sameValue } from "../channel-attrs";
import { CHANNEL_KIND_TO_TYPE, type SnapChannel } from "../snapshot";
import type { CategorySpec, ChannelSpec } from "../spec";
import type { PlanContext } from "./context";
import { arrange, changedWindow } from "./order";
import { buildOverwrites, currentOverwrites, overwritesEqual } from "./overwrites";
import type { ApiBody, ChannelOrderGroup, ChannelRef, OverwritePlan, ParentRef, Step } from "./types";

const TEXT_LIKE = new Set<number>([ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum]);
const VOICE_LIKE = new Set<number>([ChannelType.GuildVoice, ChannelType.GuildStageVoice]);
const CONVERTIBLE = new Set<number>([ChannelType.GuildText, ChannelType.GuildAnnouncement]);

// Mirrors Discord's own normalization of text-like channel names.
export function normalizeChannelName(name: string, type: number): string {
  const trimmed = name.trim();
  return TEXT_LIKE.has(type) ? trimmed.toLowerCase().replace(/\s+/g, "-") : trimmed;
}

interface PendingChannel {
  spec: ChannelSpec;
  type: number;
  name: string;
  ref: string;
  parent: ParentRef;
  category: string | null;
  label: string;
  match?: SnapChannel;
}

const refKey = (r: ChannelRef | null) => (r === null ? "root" : r.kind === "existing" ? r.id : `new:${r.ref}`);

function toPending(spec: ChannelSpec, parent: ParentRef, category: string | null): PendingChannel {
  const type = CHANNEL_KIND_TO_TYPE[spec.type];
  const name = normalizeChannelName(spec.name, type);
  const label = t('Channel "{prefix}{name}"', { prefix: category ? `${category} / ` : "", name });
  return { spec, type, name, parent, category, label, ref: `${refKey(parent)}/${type}/${name}` };
}

export function planChannels(ctx: PlanContext, categories: CategorySpec[], channels: ChannelSpec[]) {
  const categoryCreates: Step[] = [];
  const categoryUpdates: Step[] = [];
  const creates: Step[] = [];
  const updates: Step[] = [];
  const pending: PendingChannel[] = [];
  const categoryOverwrites = new Map<string, OverwritePlan[]>();
  const declaredCategories: ChannelRef[] = [];

  for (const cat of categories) {
    const label = t('Category "{name}"', { name: cat.name });
    const existing = ctx.unique(
      ctx.snap.channels.filter(
        (c) => c.type === ChannelType.GuildCategory && (cat.id ? c.id === cat.id : c.name === cat.name),
      ),
      label,
    );
    if (existing === null) continue;
    if (cat.id && !existing) {
      ctx.error(t("{label} (ID {id}) was not found", { label, id: cat.id }));
      continue;
    }
    const parent: ChannelRef = existing
      ? { kind: "existing", id: existing.id }
      : { kind: "new", ref: `category:${cat.name}` };
    if (categoryOverwrites.has(refKey(parent))) {
      ctx.error(t("{label} is defined more than once", { label }));
      continue;
    }
    const ow = cat.overwrites && buildOverwrites(ctx, cat.overwrites, existing, label);
    categoryOverwrites.set(refKey(parent), ow ?? (existing ? currentOverwrites(existing) : []));
    declaredCategories.push(parent);

    if (!existing) {
      categoryCreates.push({
        op: "create_channel",
        ref: (parent as { ref: string }).ref,
        name: cat.name,
        type: ChannelType.GuildCategory,
        parent: null,
        body: {},
        ...(ow ? { overwrites: ow } : {}),
      });
    } else {
      ctx.claimedChannels.add(existing.id);
      const body: ApiBody = existing.name !== cat.name ? { name: cat.name } : {};
      const owChanged = ow && !overwritesEqual(ow, existing);
      if (Object.keys(body).length > 0 || owChanged)
        categoryUpdates.push({
          op: "update_channel",
          channelId: existing.id,
          name: existing.name,
          type: existing.type,
          body,
          ...(owChanged ? { overwrites: ow } : {}),
        });
    }
    pending.push(...cat.channels.map((ch) => toPending(ch, parent, cat.name)));
  }
  pending.push(...channels.map((ch) => toPending(ch, null, null)));

  const resolved = matchChannels(ctx, pending);
  for (const p of resolved) {
    const cur = p.match;
    const body: ApiBody = {};
    for (const attr of CHANNEL_ATTRS) {
      const value = p.spec[attr.key as keyof ChannelSpec];
      if (value === undefined) continue;
      if (!attr.types.includes(p.type)) {
        ctx.warn(
          t('{label}: "{setting}" can\'t be set on this type of channel, so it is ignored', {
            label: p.label,
            setting: t(attr.label),
          }),
        );
        continue;
      }
      if (cur && sameValue(attr, value, cur.raw)) continue;
      body[attr.api] = attr.toApi ? attr.toApi(value, cur?.raw ?? {}) : value;
    }

    let ow: OverwritePlan[] | undefined;
    if (p.spec.syncPermissions) {
      if (p.spec.overwrites)
        ctx.error(t("{label}: syncPermissions and overwrites can't be used together", { label: p.label }));
      if (p.parent === null)
        ctx.error(t("{label}: it is not in a category, so permissions can't be synced", { label: p.label }));
      else ow = categoryOverwrites.get(refKey(p.parent));
    } else if (p.spec.overwrites) ow = buildOverwrites(ctx, p.spec.overwrites, cur, p.label);

    if (!cur) {
      creates.push({
        op: "create_channel",
        ref: p.ref,
        name: p.name,
        type: p.type,
        parent: p.parent,
        body,
        ...(ow ? { overwrites: ow } : {}),
      });
      continue;
    }
    if (cur.name !== p.name) body.name = p.name;
    if (cur.type !== p.type) {
      body.type = p.type;
      if (p.type === ChannelType.GuildAnnouncement && !ctx.snap.guild.features.includes("NEWS"))
        ctx.error(t("{label}: announcement channels need a Community server", { label: p.label }));
    }
    const parentChanged = refKey(p.parent) !== (cur.parentId ?? "root");
    const owChanged = ow && !overwritesEqual(ow, cur);
    if (Object.keys(body).length > 0 || parentChanged || owChanged)
      updates.push({
        op: "update_channel",
        channelId: cur.id,
        name: cur.name,
        type: cur.type,
        body,
        ...(parentChanged ? { parent: p.parent } : {}),
        ...(owChanged ? { overwrites: ow } : {}),
      });
  }

  const order = planChannelOrder(ctx, declaredCategories, resolved);
  return { categoryCreates, categoryUpdates, creates, updates, order };
}

function matchChannels(ctx: PlanContext, pending: PendingChannel[]): PendingChannel[] {
  const { snap, claimedChannels: claimed } = ctx;
  const seen = new Set<string>();
  const valid: PendingChannel[] = [];

  for (const p of pending) {
    const key = p.spec.id ?? p.ref;
    if (seen.has(key)) {
      ctx.error(t("{label} is defined more than once", { label: p.label }));
      continue;
    }
    seen.add(key);
    if (p.spec.id) {
      const found = snap.channels.find((c) => c.id === p.spec.id);
      if (!found) {
        ctx.error(t("{label} (ID {id}) was not found", { label: p.label, id: p.spec.id }));
        continue;
      }
      if (found.type !== p.type && !(CONVERTIBLE.has(found.type) && CONVERTIBLE.has(p.type))) {
        ctx.error(
          t("{label}: the type of an existing channel can't be changed (only between text and announcement)", {
            label: p.label,
          }),
        );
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
    const m = ctx.unique(
      snap.channels.filter((c) => sameKind(c, p) && c.parentId === parentId),
      p.label,
    );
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

function planChannelOrder(
  ctx: PlanContext,
  declaredCategories: ChannelRef[],
  resolved: PendingChannel[],
): Step | undefined {
  const { snap } = ctx;
  const sorted = [...snap.channels].sort((a, b) => a.position - b.position || (BigInt(a.id) < BigInt(b.id) ? -1 : 1));
  const groups: ChannelOrderGroup[] = [];
  const toRef = (k: string): ChannelRef =>
    k.startsWith("new:") ? { kind: "new", ref: k.slice(4) } : { kind: "existing", id: k };

  // Discord's position for created or moved-in channels is unpredictable, so place them explicitly.
  const consider = (label: string, current: string[], declared: string[], arrivals: string[], force: boolean) => {
    const desired = arrange(current, declared);
    if ((force && desired.length > 1) || changedWindow(desired, [...current, ...arrivals]))
      groups.push({ label, channels: desired.map(toRef) });
  };

  consider(
    t("category"),
    sorted.filter((c) => c.type === ChannelType.GuildCategory).map((c) => c.id),
    declaredCategories.map(refKey),
    declaredCategories.filter((r) => r.kind === "new").map(refKey),
    false,
  );

  const parentKeys = new Set(resolved.map((p) => refKey(p.parent)));
  for (const parentKey of parentKeys) {
    for (const voice of [false, true]) {
      const inBucket = (type: number) => VOICE_LIKE.has(type) === voice;
      const members = resolved.filter((p) => refKey(p.parent) === parentKey && inBucket(p.type));
      if (members.length === 0) continue;
      const leaving = new Set(
        resolved.filter((p) => p.match && refKey(p.parent) !== parentKey).map((p) => p.match!.id),
      );
      const current = sorted
        .filter((c) => (c.parentId ?? "root") === parentKey && c.type !== ChannelType.GuildCategory && inBucket(c.type))
        .map((c) => c.id)
        .filter((id) => !leaving.has(id));
      const keyOf = (p: PendingChannel) => (p.match ? p.match.id : `new:${p.ref}`);
      const movedIn = members.filter((p) => p.match && (p.match.parentId ?? "root") !== parentKey).map(keyOf);
      const created = members.filter((p) => !p.match).map(keyOf);
      const where = members[0]!.category ? t('category "{name}"', { name: members[0]!.category }) : t("no category");
      const arrivals = [...movedIn, ...created];
      consider(
        t("{type} channels in {where}", { where, type: voice ? t("voice") : t("text") }),
        current,
        members.map(keyOf),
        arrivals,
        arrivals.length > 0,
      );
    }
  }
  return groups.length ? { op: "reorder_channels", groups } : undefined;
}
