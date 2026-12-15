import { t } from "../i18n";
import { PermissionFlagsBits } from "discord-api-types/v10";
import { checkMediaUrl } from "../media";
import type { EmojiSpec, ServerSpec, SoundSpec, StickerSpec } from "../spec";
import type { PlanContext } from "./context";
import { resolveRole } from "./refs";
import type { ApiBody, Step } from "./types";

export function planExpressions(
  ctx: PlanContext,
  emojis: EmojiSpec[],
  stickers: StickerSpec[],
  sounds: SoundSpec[],
  del: ServerSpec["delete"],
): Step[] {
  const { snap } = ctx;
  const steps: Step[] = [];
  const needImage = (image: string | undefined, label: string, field = "image") => {
    if (!image) return ctx.error(t("{field} (URL) is required to create {label}", { label, field }));
    const problem = checkMediaUrl(image);
    if (problem) ctx.error(`${label}: ${problem}`);
  };
  const byIdOrName = <T extends { id: string; name: string }>(
    list: T[],
    spec: { id?: string; name: string },
    label: string,
  ) => {
    const found = ctx.unique(
      list.filter((x) => (spec.id ? x.id === spec.id : x.name === spec.name)),
      label,
    );
    if (spec.id && found === undefined) ctx.error(t("{label} (ID {id}) was not found", { label, id: spec.id }));
    return found;
  };

  const seenEmojis = new Set<string>();
  for (const e of emojis) {
    const label = t('Emoji "{name}"', { name: e.name });
    const existing = byIdOrName(snap.emojis, e, label);
    if (existing === null || (e.id && !existing)) continue;
    if (seenEmojis.has(existing?.id ?? e.name)) {
      ctx.error(t("{label} is defined more than once", { label }));
      continue;
    }
    seenEmojis.add(existing?.id ?? e.name);
    const roles = e.roles?.flatMap((r) => resolveRole(ctx, r, label) ?? []);
    if (!existing) {
      needImage(e.image, label);
      steps.push({ op: "create_emoji", name: e.name, image: e.image ?? "", roles: roles ?? [] });
      continue;
    }
    if (existing.managed) {
      ctx.error(t("{label} is managed by an integration, so it can't be changed", { label }));
      continue;
    }
    const body: ApiBody = existing.name !== e.name ? { name: e.name } : {};
    const sameRoles =
      roles !== undefined &&
      roles.every((r) => r.kind === "role") &&
      [...roles.map((r) => (r as { id: string }).id)].sort().join() === [...existing.roles].sort().join();
    if (Object.keys(body).length || (roles && !sameRoles))
      steps.push({
        op: "update_emoji",
        emojiId: existing.id,
        name: existing.name,
        body,
        ...(roles && !sameRoles ? { roles } : {}),
      });
  }

  for (const st of stickers) {
    const label = t('Sticker "{name}"', { name: st.name });
    const existing = byIdOrName(snap.stickers, st, label);
    if (existing === null || (st.id && !existing)) continue;
    const want = { name: st.name, description: st.description ?? "", tags: st.emoji };
    if (!existing) {
      needImage(st.image, label);
      steps.push({ op: "create_sticker", ...want, image: st.image ?? "" });
      continue;
    }
    const body = Object.fromEntries(Object.entries(want).filter(([k, v]) => existing[k as keyof typeof want] !== v));
    if (Object.keys(body).length)
      steps.push({ op: "update_sticker", stickerId: existing.id, name: existing.name, body });
  }

  for (const snd of sounds) {
    const label = t('Sound "{name}"', { name: snd.name });
    const existing = byIdOrName(snap.sounds, snd, label);
    if (existing === null || (snd.id && !existing)) continue;
    if (!existing) {
      needImage(snd.sound, label, "sound");
      steps.push({
        op: "create_sound",
        name: snd.name,
        sound: snd.sound ?? "",
        volume: snd.volume ?? 1,
        emoji: snd.emoji ?? null,
      });
      continue;
    }
    const body: ApiBody = {};
    if (existing.name !== snd.name) body.name = snd.name;
    if (snd.volume !== undefined && Math.abs(existing.volume - snd.volume) > 1e-6) body.volume = snd.volume;
    if (snd.emoji !== undefined && existing.emoji !== snd.emoji) body.emoji_name = snd.emoji;
    if (Object.keys(body).length) steps.push({ op: "update_sound", soundId: existing.id, name: existing.name, body });
  }

  for (const ref of del.soundboard) {
    const snd = ctx.unique(
      snap.sounds.filter((x) => x.id === ref || x.name === ref),
      t('Sound to delete "{ref}"', { ref }),
    );
    if (snd === undefined) ctx.warn(t('The sound to delete "{ref}" was not found, so it is skipped', { ref }));
    else if (snd) steps.push({ op: "delete_sound", soundId: snd.id, name: snd.name });
  }

  for (const ref of del.emojis) {
    const e = ctx.unique(
      snap.emojis.filter((x) => x.id === ref || x.name === ref),
      t('Emoji to delete "{ref}"', { ref }),
    );
    if (e === undefined) ctx.warn(t('The emoji to delete "{ref}" was not found, so it is skipped', { ref }));
    else if (e) steps.push({ op: "delete_emoji", emojiId: e.id, name: e.name });
  }
  for (const ref of del.stickers) {
    const st = ctx.unique(
      snap.stickers.filter((x) => x.id === ref || x.name === ref),
      t('Sticker to delete "{ref}"', { ref }),
    );
    if (st === undefined) ctx.warn(t('The sticker to delete "{ref}" was not found, so it is skipped', { ref }));
    else if (st) steps.push({ op: "delete_sticker", stickerId: st.id, name: st.name });
  }

  if (steps.length)
    ctx.requirePermission(PermissionFlagsBits.ManageGuildExpressions, "Manage Expressions (ManageGuildExpressions)");
  return steps;
}
