import type { Control, Publication } from "./schema";
import type { AccessSnapshot } from "../snapshot";

function rows(controls: Control[], snap: AccessSnapshot, deliveryId: string) {
  const rows: { type: number; components: Record<string, unknown>[] }[] = [];
  let buttons: Record<string, unknown>[] = [];
  controls.forEach((c, i) => {
    const custom_id = "post:" + deliveryId + ":" + i;
    if (c.type === "menu") {
      rows.push({
        type: 1,
        components: [
          {
            type: 3,
            custom_id,
            placeholder: c.label,
            options: c.roles.map((value) => ({ value, label: snap.roles.find((r) => r.id === value)?.name ?? value })),
          },
        ],
      });
      buttons = [];
      return;
    }
    if (!buttons.length) rows.push({ type: 1, components: buttons });
    const base = { type: 2, label: c.label };
    if (c.type === "link") buttons.push({ ...base, style: 5, url: c.url });
    else
      buttons.push({
        ...base,
        style: 2,
        custom_id: c.type === "ticket" ? "tk:open:" + c.panel + ":" + c.ticket : custom_id,
      });
  });
  return rows;
}

export function discordBody(v: Publication, snap: AccessSnapshot, deliveryId: string) {
  const allowed_mentions = { parse: v.mentions ? ["users", "roles", "everyone"] : [] };
  const components = rows(v.controls ?? [], snap, deliveryId);
  if (v.sections) {
    const blocks = v.sections.flatMap((content, i) => [
      ...(i ? [{ type: 14, spacing: 1, divider: true }] : []),
      { type: 10, content },
    ]);
    return {
      flags: 32768,
      allowed_mentions,
      components: [
        {
          type: 17,
          accent_color: v.accent ? parseInt(v.accent.slice(1), 16) : undefined,
          components: [...blocks, ...components],
        },
      ],
    };
  }
  const embeds = v.embeds?.map((e) => ({ ...e, color: e.color ? parseInt(e.color.slice(1), 16) : undefined })) ?? [];
  return {
    content: v.content ?? "",
    embeds,
    components,
    allowed_mentions,
    ...(v.edit ? { attachments: (v.files ?? []).map((f, id) => ({ id, filename: f.name })) } : {}),
  };
}
