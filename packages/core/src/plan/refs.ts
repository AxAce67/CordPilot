import { normalizeChannelName } from "./channels";
import type { PlanContext } from "./context";
import type { ChannelRef, RoleRef, Step } from "./types";

export function resolveRole(ctx: PlanContext, ref: string, label: string): RoleRef | undefined {
  const { snap } = ctx;
  if (ref === "@everyone") return { kind: "role", id: snap.guild.id };
  if (snap.roles.some((r) => r.id === ref)) return { kind: "role", id: ref };
  if (ctx.specRoles.has(ref)) {
    const id = ctx.specRoles.get(ref);
    return id ? { kind: "role", id } : { kind: "newRole", name: ref };
  }
  const role = ctx.unique(
    snap.roles.filter((r) => r.name === ref),
    `${label}: ロール「${ref}」`,
  );
  if (role) return { kind: "role", id: role.id };
  if (role === undefined) ctx.error(`${label}: ロール「${ref}」が存在せず、specでも定義されていません`);
  return undefined;
}

export function resolveChannel(
  ctx: PlanContext,
  ref: string,
  types: readonly number[] | undefined,
  created: Step[],
  label: string,
): ChannelRef | undefined {
  const fits = (type: number) => !types || types.includes(type);
  const byId = ctx.snap.channels.find((c) => c.id === ref);
  if (byId) {
    if (fits(byId.type)) return { kind: "existing", id: byId.id };
    ctx.error(`${label}: 「${byId.name}」はこの設定に使えない種類のチャンネルです`);
    return undefined;
  }
  const matches = [
    ...ctx.snap.channels
      .filter((c) => fits(c.type) && (c.name === ref || c.name === normalizeChannelName(ref, c.type)))
      .map((c) => ({ id: c.id, ref: { kind: "existing", id: c.id } as ChannelRef })),
    ...created.flatMap((s) =>
      s.op === "create_channel" && fits(s.type) && s.name === normalizeChannelName(ref, s.type)
        ? [{ id: `new:${s.ref}`, ref: { kind: "new", ref: s.ref } as ChannelRef }]
        : [],
    ),
  ];
  const found = ctx.unique(matches, `${label}「${ref}」`);
  if (found === undefined) ctx.error(`${label}: チャンネル「${ref}」が見つかりません`);
  return found?.ref;
}
