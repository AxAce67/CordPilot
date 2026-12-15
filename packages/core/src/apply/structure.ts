import { Routes, type APIChannel, type APIRole } from "discord-api-types/v10";
import { AFTER_CREATE_KEYS } from "../channel-attrs";
import { fetchMedia } from "../media";
import type { Step } from "../plan";
import { IMAGE_RULES, type Applier, type Handlers } from "./context";

const automodBody = ({ roleId, channelId }: Applier, step: Step & { op: "create_automod" | "update_automod" }) => ({
  ...step.body,
  actions: step.actions.map((a) => ({
    type: a.type,
    metadata: { ...a.metadata, ...(a.channel ? { channel_id: channelId(a.channel) } : {}) },
  })),
  exempt_roles: step.exemptRoles.map(roleId),
  exempt_channels: step.exemptChannels.map(channelId),
});

export const structureSteps: Handlers<
  | "create_role"
  | "update_role"
  | "delete_role"
  | "reorder_roles"
  | "create_channel"
  | "update_channel"
  | "delete_channel"
  | "reorder_channels"
  | "update_guild"
  | "set_guild_image"
  | "create_emoji"
  | "update_emoji"
  | "delete_emoji"
  | "create_sticker"
  | "update_sticker"
  | "delete_sticker"
  | "create_sound"
  | "update_sound"
  | "delete_sound"
  | "delete_automod"
  | "update_welcome_screen"
  | "update_onboarding"
  | "update_widget"
  | "create_automod"
  | "update_automod"
> = {
  create_role: async ({ rest, g, reason, newRoles }, step) => {
    const role = (await rest.post(Routes.guildRoles(g), { reason, body: step.body })) as APIRole;
    newRoles.set(step.name, role.id);
    return { id: role.id };
  },
  update_role: async ({ rest, g, reason }, step) => {
    await rest.patch(Routes.guildRole(g, step.roleId), { reason, body: step.body });
  },
  delete_role: async ({ rest, g, reason }, step) => {
    await rest.delete(Routes.guildRole(g, step.roleId), { reason });
  },
  reorder_roles: async ({ reorderRoles }, step) => {
    await reorderRoles(step.order);
  },
  create_channel: async ({ rest, g, reason, parentId, overwrites, newChannels }, step) => {
    const later = Object.fromEntries(Object.entries(step.body).filter(([k]) => AFTER_CREATE_KEYS.has(k)));
    const now = Object.fromEntries(Object.entries(step.body).filter(([k]) => !AFTER_CREATE_KEYS.has(k)));
    const ch = (await rest.post(Routes.guildChannels(g), {
      reason,
      body: {
        ...now,
        name: step.name,
        type: step.type,
        parent_id: parentId(step.parent),
        ...(step.overwrites ? { permission_overwrites: overwrites(step.overwrites) } : {}),
      },
    })) as APIChannel;
    newChannels.set(step.ref, ch.id);
    if (Object.keys(later).length) await rest.patch(Routes.channel(ch.id), { reason, body: later });
    return { id: ch.id };
  },
  update_channel: async ({ rest, reason, parentId, overwrites }, step) => {
    await rest.patch(Routes.channel(step.channelId), {
      reason,
      body: {
        ...step.body,
        ...(step.parent !== undefined ? { parent_id: parentId(step.parent) } : {}),
        ...(step.overwrites ? { permission_overwrites: overwrites(step.overwrites) } : {}),
      },
    });
  },
  delete_channel: async ({ rest, reason }, step) => {
    await rest.delete(Routes.channel(step.channelId), { reason });
  },
  reorder_channels: async ({ rest, g, reason, channelId }, step) => {
    await rest.patch(Routes.guildChannels(g), {
      reason,
      body: step.groups.flatMap((grp) => grp.channels.map((c, position) => ({ id: channelId(c), position }))),
    });
  },
  update_guild: async ({ rest, g, reason, channelId }, step) => {
    await rest.patch(Routes.guild(g), {
      reason,
      body: {
        ...step.body,
        ...Object.fromEntries(Object.entries(step.channels).map(([k, ref]) => [k, ref && channelId(ref)])),
      },
    });
  },
  set_guild_image: async ({ rest, g, reason }, step) => {
    const value = step.url && (await fetchMedia(step.url, IMAGE_RULES[step.field])).dataUri;
    await rest.patch(Routes.guild(g), { reason, body: { [step.field]: value } });
  },
  create_emoji: async ({ rest, g, reason, roleId }, step) => {
    const { dataUri } = await fetchMedia(step.image, IMAGE_RULES.emoji);
    const emoji = (await rest.post(Routes.guildEmojis(g), {
      reason,
      body: { name: step.name, image: dataUri, roles: step.roles.map(roleId) },
    })) as {
      id: string;
    };
    return { id: emoji.id };
  },
  update_emoji: async ({ rest, g, reason, roleId }, step) => {
    await rest.patch(Routes.guildEmoji(g, step.emojiId), {
      reason,
      body: { ...step.body, ...(step.roles ? { roles: step.roles.map(roleId) } : {}) },
    });
  },
  delete_emoji: async ({ rest, g, reason }, step) => {
    await rest.delete(Routes.guildEmoji(g, step.emojiId), { reason });
  },
  create_sticker: async ({ rest, g, reason }, step) => {
    const img = await fetchMedia(step.image, IMAGE_RULES.sticker);
    const sticker = (await rest.post(Routes.guildStickers(g), {
      reason,
      files: [{ key: "file", name: `sticker.${img.format}`, data: img.data, contentType: `image/${img.format}` }],
      body: { name: step.name, description: step.description, tags: step.tags },
      appendToFormData: true,
    })) as { id: string };
    return { id: sticker.id };
  },
  update_sticker: async ({ rest, g, reason }, step) => {
    await rest.patch(Routes.guildSticker(g, step.stickerId), { reason, body: step.body });
  },
  delete_sticker: async ({ rest, g, reason }, step) => {
    await rest.delete(Routes.guildSticker(g, step.stickerId), { reason });
  },
  create_sound: async ({ rest, g, reason }, step) => {
    const { dataUri } = await fetchMedia(step.sound, IMAGE_RULES.sound);
    const sound = (await rest.post(Routes.guildSoundboardSounds(g), {
      reason,
      body: { name: step.name, sound: dataUri, volume: step.volume, emoji_name: step.emoji },
    })) as { sound_id: string };
    return { id: sound.sound_id };
  },
  update_sound: async ({ rest, g, reason }, step) => {
    await rest.patch(Routes.guildSoundboardSound(g, step.soundId), { reason, body: step.body });
  },
  delete_sound: async ({ rest, g, reason }, step) => {
    await rest.delete(Routes.guildSoundboardSound(g, step.soundId), { reason });
  },
  delete_automod: async ({ rest, g, reason }, step) => {
    await rest.delete(Routes.guildAutoModerationRule(g, step.ruleId), { reason });
  },
  update_welcome_screen: async ({ rest, g, reason, channelId }, step) => {
    await rest.patch(Routes.guildWelcomeScreen(g), {
      reason,
      body: {
        enabled: step.enabled,
        description: step.description,
        welcome_channels: step.channels.map((c) => ({
          channel_id: channelId(c.channel),
          description: c.description,
          emoji_name: c.emoji,
        })),
      },
    });
  },
  update_onboarding: async ({ rest, g, reason, roleId, channelId }, step) => {
    // The API requires an ID on every prompt, so new prompts get a snowflake-shaped placeholder.
    let placeholder = BigInt(Date.now() - 1420070400000) << 22n;
    await rest.put(Routes.guildOnboarding(g), {
      reason,
      body: {
        enabled: step.enabled,
        mode: step.mode,
        default_channel_ids: step.defaultChannels.map(channelId),
        prompts: step.prompts.map((p) => ({
          id: p.id ?? String(placeholder++),
          title: p.title,
          type: p.type,
          single_select: p.singleSelect,
          required: p.required,
          in_onboarding: p.inOnboarding,
          options: p.options.map((o) => ({
            title: o.title,
            description: o.description,
            emoji_name: o.emoji,
            role_ids: o.roles.map(roleId),
            channel_ids: o.channels.map(channelId),
          })),
        })),
      },
    });
  },
  update_widget: async ({ rest, g, reason, channelId }, step) => {
    await rest.patch(Routes.guildWidgetSettings(g), {
      reason,
      body: {
        ...(step.enabled !== undefined ? { enabled: step.enabled } : {}),
        ...(step.channel !== undefined ? { channel_id: step.channel && channelId(step.channel) } : {}),
      },
    });
  },
  create_automod: async (a, step) => {
    const rule = (await a.rest.post(Routes.guildAutoModerationRules(a.g), {
      reason: a.reason,
      body: automodBody(a, step),
    })) as { id: string };
    return { id: rule.id };
  },
  update_automod: async (a, step) => {
    await a.rest.patch(Routes.guildAutoModerationRule(a.g, step.ruleId), {
      reason: a.reason,
      body: automodBody(a, step),
    });
  },
};
