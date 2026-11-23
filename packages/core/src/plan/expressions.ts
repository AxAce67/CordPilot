import { PermissionFlagsBits } from "discord-api-types/v10";
import { checkImageUrl } from "../images";
import type { EmojiSpec, ServerSpec, StickerSpec } from "../spec";
import type { PlanContext } from "./context";
import { resolveRole } from "./refs";
import type { ApiBody, Step } from "./types";

export function planExpressions(ctx: PlanContext, emojis: EmojiSpec[], stickers: StickerSpec[], del: ServerSpec["delete"]): Step[] {
  const { snap } = ctx;
  const steps: Step[] = [];
  const needImage = (image: string | undefined, label: string) => {
    if (!image) return ctx.error(`${label}を作成するには image（画像URL）が必要です`);
    const problem = checkImageUrl(image);
    if (problem) ctx.error(`${label}: ${problem}`);
  };
  const byIdOrName = <T extends { id: string; name: string }>(list: T[], spec: { id?: string; name: string }, label: string) => {
    const found = ctx.unique(list.filter((x) => (spec.id ? x.id === spec.id : x.name === spec.name)), label);
    if (spec.id && found === undefined) ctx.error(`${label}（ID ${spec.id}）が見つかりません`);
    return found;
  };

  const seenEmojis = new Set<string>();
  for (const e of emojis) {
    const label = `絵文字「${e.name}」`;
    const existing = byIdOrName(snap.emojis, e, label);
    if (existing === null || (e.id && !existing)) continue;
    if (seenEmojis.has(existing?.id ?? e.name)) {
      ctx.error(`${label}が重複して定義されています`);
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
      ctx.error(`${label}は連携サービスが管理しているため変更できません`);
      continue;
    }
    const body: ApiBody = existing.name !== e.name ? { name: e.name } : {};
    const sameRoles =
      roles !== undefined &&
      roles.every((r) => r.kind === "role") &&
      [...roles.map((r) => (r as { id: string }).id)].sort().join() === [...existing.roles].sort().join();
    if (Object.keys(body).length || (roles && !sameRoles))
      steps.push({ op: "update_emoji", emojiId: existing.id, name: existing.name, body, ...(roles && !sameRoles ? { roles } : {}) });
  }

  for (const st of stickers) {
    const label = `スタンプ「${st.name}」`;
    const existing = byIdOrName(snap.stickers, st, label);
    if (existing === null || (st.id && !existing)) continue;
    const want = { name: st.name, description: st.description ?? "", tags: st.emoji };
    if (!existing) {
      needImage(st.image, label);
      steps.push({ op: "create_sticker", ...want, image: st.image ?? "" });
      continue;
    }
    const body = Object.fromEntries(Object.entries(want).filter(([k, v]) => existing[k as keyof typeof want] !== v));
    if (Object.keys(body).length) steps.push({ op: "update_sticker", stickerId: existing.id, name: existing.name, body });
  }

  for (const ref of del.emojis) {
    const e = ctx.unique(snap.emojis.filter((x) => x.id === ref || x.name === ref), `削除対象の絵文字「${ref}」`);
    if (e === undefined) ctx.warn(`削除対象の絵文字「${ref}」が見つからないためスキップします`);
    else if (e) steps.push({ op: "delete_emoji", emojiId: e.id, name: e.name });
  }
  for (const ref of del.stickers) {
    const st = ctx.unique(snap.stickers.filter((x) => x.id === ref || x.name === ref), `削除対象のスタンプ「${ref}」`);
    if (st === undefined) ctx.warn(`削除対象のスタンプ「${ref}」が見つからないためスキップします`);
    else if (st) steps.push({ op: "delete_sticker", stickerId: st.id, name: st.name });
  }

  if (steps.length) ctx.requirePermission(PermissionFlagsBits.ManageGuildExpressions, "絵文字・スタンプの管理 (ManageGuildExpressions)");
  return steps;
}
