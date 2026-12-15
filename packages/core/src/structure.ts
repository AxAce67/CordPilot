import { t } from "./i18n";
import { ChannelType } from "discord-api-types/v10";
import { exportSpec } from "./spec-export";
import { fromBits } from "./permissions";
import type { Snapshot } from "./snapshot";
import type { ServerSpecInput } from "./spec";

export const STRUCTURE_SECTIONS = [
  "guild",
  "roles",
  "categories",
  "channels",
  "emojis",
  "stickers",
  "soundboard",
  "automod",
  "welcomeScreen",
  "onboarding",
] as const;
type StructureSection = (typeof STRUCTURE_SECTIONS)[number];

export interface StructureOptions {
  view?: "auto" | "summary" | "full";
  sections?: StructureSection[];
  category?: string;
  compact?: boolean;
}

const LARGE = { channels: 100, roles: 75 };

export function summarize(snap: Snapshot) {
  const channels = snap.channels.filter((c) => c.type !== ChannelType.GuildCategory);
  const spec = exportSpec(snap);
  return {
    view: "summary",
    guild: snap.guild.name,
    counts: {
      roles: snap.roles.length - 1,
      categories: snap.channels.length - channels.length,
      channels: channels.length,
      emojis: snap.emojis.length,
      stickers: snap.stickers.length,
      soundboard: snap.sounds.length,
      automod: snap.automod?.length ?? null,
    },
    roles: (spec.roles ?? []).map((r) => ({ id: r.id, name: r.name })),
    categories: (spec.categories ?? []).map((c) => ({ id: c.id, name: c.name, channels: c.channels?.length ?? 0 })),
    uncategorizedChannels: spec.channels?.length ?? 0,
    hint: t('For details, narrow it down with sections (e.g. ["roles"]) or category (a category name or ID)'),
  };
}

function compactSpec(spec: ServerSpecInput, everyonePerms: string): ServerSpecInput {
  const base = new Set(fromBits(everyonePerms));
  const strip = <T extends Record<string, unknown>>(entry: T) => {
    const { overwrites, syncPermissions, ...rest } = entry;
    return {
      ...rest,
      ...(overwrites
        ? {
            permissionNote: t("{count} permission overwrites (left out in compact)", {
              count: (overwrites as unknown[]).length,
            }),
          }
        : {}),
      ...(syncPermissions ? { permissionNote: t("synced with the category") } : {}),
    };
  };
  return {
    ...spec,
    ...(spec.roles && {
      roles: spec.roles.map(({ permissions, ...r }) => ({
        ...r,
        permissionSummary: t("in addition to @everyone: {permissions}", {
          permissions: (permissions ?? []).filter((p) => !base.has(p)).join(", ") || t("none"),
        }),
      })),
    }),
    ...(spec.categories && {
      categories: spec.categories.map((c) => ({ ...strip(c), channels: (c.channels ?? []).map(strip) })),
    }),
    ...(spec.channels && { channels: spec.channels.map(strip) }),
  } as ServerSpecInput;
}

export function serverStructure(snap: Snapshot, opts: StructureOptions = {}) {
  const view = opts.view ?? "auto";
  const filtered = Boolean(opts.sections?.length || opts.category);
  const large = snap.channels.length > LARGE.channels || snap.roles.length > LARGE.roles;
  if (view === "summary" || (view === "auto" && large && !filtered)) return summarize(snap);

  let spec = exportSpec(snap) as ServerSpecInput & Record<string, unknown>;
  if (opts.category) {
    const cats = (spec.categories ?? []).filter((c) => c.id === opts.category || c.name === opts.category);
    if (!cats.length) throw new Error(t('The category "{category}" was not found', { category: opts.category }));
    spec = { categories: cats };
  } else if (opts.sections?.length) {
    spec = Object.fromEntries(opts.sections.flatMap((k) => (spec[k] !== undefined ? [[k, spec[k]]] : [])));
  }
  const everyone = snap.roles.find((r) => r.id === snap.guild.id)?.permissions ?? "0";
  return opts.compact ? compactSpec(spec, everyone) : spec;
}
