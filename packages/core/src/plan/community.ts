import { has } from "../permissions";
import { PermissionFlagsBits, type APIGuildOnboarding, type APIGuildWelcomeScreen } from "discord-api-types/v10";
import type { OnboardingSpec, WelcomeScreenSpec } from "../spec";
import { stableStringify } from "../util";
import type { PlanContext } from "./context";
import { resolveChannel, resolveRole } from "./refs";
import type { ChannelRef, OnboardingPromptPlan, RoleRef, Step } from "./types";

const idsOf = (refs: (RoleRef | ChannelRef)[]) =>
  refs.every((r) => r.kind === "role" || r.kind === "existing")
    ? refs.map((r) => (r as { id: string }).id).sort()
    : undefined;

function canonicalWelcome(enabled: boolean, w: Pick<APIGuildWelcomeScreen, "description" | "welcome_channels">) {
  return {
    enabled,
    description: w.description ?? null,
    channels: w.welcome_channels.map((c) => ({
      channel_id: c.channel_id,
      description: c.description,
      emoji_name: c.emoji_name ?? null,
    })),
  };
}

function canonicalOnboarding(o: Pick<APIGuildOnboarding, "enabled" | "mode" | "default_channel_ids" | "prompts">) {
  return {
    enabled: o.enabled,
    mode: o.mode,
    default_channel_ids: [...o.default_channel_ids].sort(),
    prompts: o.prompts.map((p) => ({
      title: p.title,
      type: p.type,
      single_select: p.single_select,
      required: p.required,
      in_onboarding: p.in_onboarding,
      options: p.options.map((x) => ({
        title: x.title,
        description: x.description || null,
        emoji_name: x.emoji?.name ?? null,
        role_ids: [...x.role_ids].sort(),
        channel_ids: [...x.channel_ids].sort(),
      })),
    })),
  };
}

function everyoneCanView(ctx: PlanContext, ref: ChannelRef | undefined): boolean {
  if (!ref || ref.kind === "new") return true;
  const { snap } = ctx;
  const channel = snap.channels.find((c) => c.id === ref.id);
  const base = BigInt(snap.roles.find((r) => r.id === snap.guild.id)?.permissions ?? "0");
  const ow = channel?.overwrites.find((o) => o.id === snap.guild.id);
  const perms = (base & ~BigInt(ow?.deny ?? "0")) | BigInt(ow?.allow ?? "0");
  return has(perms, PermissionFlagsBits.ViewChannel);
}

export function planCommunity(
  ctx: PlanContext,
  welcome: WelcomeScreenSpec | undefined,
  onboarding: OnboardingSpec | undefined,
  created: Step[],
  willBeCommunity: boolean,
): Step[] {
  if (!welcome && !onboarding) return [];
  if (!willBeCommunity) {
    ctx.error("ウェルカム画面とオンボーディングはコミュニティサーバーでのみ設定できます");
    return [];
  }
  const { snap } = ctx;
  const steps: Step[] = [];

  if (welcome) {
    const channels = welcome.channels.map((c) => ({
      channel: resolveChannel(ctx, c.channel, undefined, created, "ウェルカム画面"),
      description: c.description,
      emoji: c.emoji ?? null,
    }));
    for (const [i, c] of channels.entries())
      if (!everyoneCanView(ctx, c.channel))
        ctx.error(`ウェルカム画面: 「${welcome.channels[i]!.channel}」は@everyoneが閲覧できないため使えません`);
    const current = snap.welcomeScreen;
    const enabled = welcome.enabled ?? snap.guild.features.includes("WELCOME_SCREEN_ENABLED");
    const description = welcome.description !== undefined ? welcome.description : (current?.description ?? null);
    const allExisting = channels.every((c) => c.channel?.kind === "existing");
    const desired =
      allExisting &&
      canonicalWelcome(enabled, {
        description,
        welcome_channels: channels.map((c) => ({
          channel_id: (c.channel as { id: string }).id,
          description: c.description,
          emoji_id: null,
          emoji_name: c.emoji,
        })),
      });
    const same =
      current &&
      desired &&
      stableStringify(desired) ===
        stableStringify(canonicalWelcome(snap.guild.features.includes("WELCOME_SCREEN_ENABLED"), current));
    if (!same && channels.every((c) => c.channel))
      steps.push({
        op: "update_welcome_screen",
        enabled,
        description,
        channels: channels.map((c) => ({ channel: c.channel!, description: c.description, emoji: c.emoji })),
      });
  }

  if (onboarding) {
    const label = "オンボーディング";
    const defaults = onboarding.defaultChannels.flatMap((c) => resolveChannel(ctx, c, undefined, created, label) ?? []);
    for (const [i, c] of defaults.entries())
      if (!everyoneCanView(ctx, c))
        ctx.error(
          `${label}: 既定のチャンネル「${onboarding.defaultChannels[i]}」は@everyoneが閲覧できないため使えません`,
        );
    for (const p of onboarding.prompts)
      for (const o of p.options)
        if (!o.roles.length && !o.channels.length)
          ctx.error(`${label}「${p.title}」の選択肢「${o.title}」にはロールかチャンネルが最低1つ必要です`);
    const prompts: OnboardingPromptPlan[] = onboarding.prompts.map((p) => ({
      id: snap.onboarding?.prompts.find((x) => x.title === p.title)?.id,
      title: p.title,
      type: p.type === "dropdown" ? 1 : 0,
      singleSelect: p.singleSelect,
      required: p.required,
      inOnboarding: p.inOnboarding,
      options: p.options.map((o) => ({
        title: o.title,
        description: o.description ?? null,
        emoji: o.emoji ?? null,
        roles: o.roles.flatMap((r) => resolveRole(ctx, r, `${label}「${p.title}」`) ?? []),
        channels: o.channels.flatMap((c) => resolveChannel(ctx, c, undefined, created, `${label}「${p.title}」`) ?? []),
      })),
    }));
    const mode = onboarding.mode === "advanced" ? 1 : 0;
    const defaultIds = idsOf(defaults);
    const optionIds = prompts.flatMap((p) => p.options.map((o) => [idsOf(o.roles), idsOf(o.channels)] as const));
    const resolvable = defaultIds && optionIds.every(([r, c]) => r && c);
    const desired =
      resolvable &&
      canonicalOnboarding({
        enabled: onboarding.enabled,
        mode,
        default_channel_ids: defaultIds,
        prompts: prompts.map((p) => ({
          id: "",
          title: p.title,
          type: p.type,
          single_select: p.singleSelect,
          required: p.required,
          in_onboarding: p.inOnboarding,
          options: p.options.map((o) => ({
            id: "",
            title: o.title,
            description: o.description,
            emoji: { id: null, name: o.emoji },
            role_ids: idsOf(o.roles)!,
            channel_ids: idsOf(o.channels)!,
          })),
        })),
      });
    const same =
      snap.onboarding && desired && stableStringify(desired) === stableStringify(canonicalOnboarding(snap.onboarding));
    if (!same)
      steps.push({ op: "update_onboarding", enabled: onboarding.enabled, mode, defaultChannels: defaults, prompts });
  }

  if (steps.length) ctx.requirePermission(PermissionFlagsBits.ManageGuild, "サーバーの管理 (ManageGuild)");
  return steps;
}
