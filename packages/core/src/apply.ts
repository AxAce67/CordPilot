import {safeFailure} from "./util"
import type { REST } from "@discordjs/rest";
import { Routes, type APIChannel, type APIInvite, type APIRole, type APIWebhook } from "discord-api-types/v10";
import { fetchMedia } from "./media";
import { changedWindow } from "./plan/order";
import { AFTER_CREATE_KEYS } from "./channel-attrs";
import type { ChannelRef, OverwritePlan, ParentRef, Plan, RoleRef, Step } from "./plan";
import { compareRoles } from "./snapshot";

export interface StepResult {
  index: number;
  ok: boolean;
  id?: string;
  output?: string;
  error?: string;
}

export interface ApplyResult {
  error?:string;
  ok: boolean;
  results: StepResult[];
}

const IMAGE_RULES = {
  icon: { maxBytes: 10 * 1024 * 1024, formats: ["png", "jpeg", "gif", "webp"] },
  banner: { maxBytes: 10 * 1024 * 1024, formats: ["png", "jpeg", "gif", "webp"] },
  splash: { maxBytes: 10 * 1024 * 1024, formats: ["png", "jpeg", "webp"] },
  event: { maxBytes: 10 * 1024 * 1024, formats: ["png", "jpeg", "gif", "webp"] },
  emoji: { maxBytes: 256 * 1024, formats: ["png", "jpeg", "gif", "webp"] },
  sticker: { maxBytes: 512 * 1024, formats: ["png", "gif"] },
  sound: { maxBytes: 512 * 1024, formats: ["mp3", "ogg"] },
} as const;

export async function applyPlan(
  rest: REST,
  plan: Plan,
  opts: {
    reason?: string;
    notifyUserId?: string | null;
    onProgress?: (results: StepResult[]) => Promise<void>;
    lockdown?:(step:Extract<Step,{op:"lockdown"}>)=>Promise<void>;
    publish?:()=>Promise<{id?:string;output:string}>;
    saveCase?:(step:Extract<Step,{op:"staff_case"}>)=>Promise<void>;
    assignTicket?: (step: Extract<Step,{op:"assign_ticket"}>)=>Promise<unknown>;
    reviewMember?: (step: Extract<Step,{op:"review_member"}>)=>Promise<void>;
    writeModuleConfig?: (module: string, config: unknown) => Promise<void>;
  } = {},
): Promise<ApplyResult> {
  const g = plan.guildId;
  const reason = opts.reason;
  const newRoles = new Map<string, string>();
  const newChannels = new Map<string, string>();
  const postedPanels = new Map<string, string>();
  const results: StepResult[] = [];

  const roleId = (r: RoleRef) => {
    if (r.kind === "role") return r.id;
    const id = newRoles.get(r.name);
    if (!id) throw new Error(`ロール「${r.name}」が作成されていません`);
    return id;
  };
  const channelId = (c: ChannelRef) => {
    if (c.kind === "existing") return c.id;
    const id = newChannels.get(c.ref);
    if (!id) throw new Error(`チャンネル ${c.ref} が作成されていません`);
    return id;
  };
  const parentId = (p: ParentRef) => (p === null ? null : channelId(p));
  const overwrites = (list: OverwritePlan[]) =>
    list.map((o) => ({
      id: o.target.kind === "member" ? o.target.id : roleId(o.target),
      type: o.target.kind === "member" ? 1 : 0,
      allow: o.allow,
      deny: o.deny,
    }));

  const sortedRoles = async () =>
    ((await rest.get(Routes.guildRoles(g))) as APIRole[]).filter((r) => r.id !== g).sort((a, b) => compareRoles(b, a));

  // Discord sets the given positions, sorts by (position, older first) and renumbers all roles 1..n.
  // A no-op update first removes ties and gaps, so the changed tail can then be numbered n..1 exactly.
  const reorderRoles = async (order: RoleRef[]) => {
    const desired = order.map(roleId);
    let roles = await sortedRoles();
    if (roles.map((r) => r.id).sort().join() !== [...desired].sort().join())
      throw new Error("ロールの構成が変わったため並び替えを中止しました");
    if (roles.some((r, i) => r.position !== roles.length - i)) {
      const lowest = roles.at(-1)!;
      await rest.patch(Routes.guildRoles(g), { reason, body: [{ id: lowest.id, position: lowest.position }] });
      roles = await sortedRoles();
    }
    const window = changedWindow(desired, roles.map((r) => r.id));
    if (!window) return;
    const tail = desired.slice(window[0]);
    await rest.patch(Routes.guildRoles(g), { reason, body: tail.map((id, i) => ({ id, position: tail.length - i })) });
  };

  const sendDm = async (userId: string, content: string) => {
    const dm = (await rest.post(Routes.userChannels(), { body: { recipient_id: userId } })) as APIChannel;
    await rest.post(Routes.channelMessages(dm.id), { body: { content } });
  };

  const run = async (step: Step): Promise<{ id?: string; output?: string } | undefined> => {
    const why = "reason" in step && step.reason ? `${reason}: ${step.reason}` : reason;
    switch (step.op) {
      case "create_role": {
        const role = (await rest.post(Routes.guildRoles(g), { reason, body: step.body })) as APIRole;
        newRoles.set(step.name, role.id);
        return { id: role.id };
      }
      case "update_role":
        await rest.patch(Routes.guildRole(g, step.roleId), { reason, body: step.body });
        return;
      case "delete_role":
        await rest.delete(Routes.guildRole(g, step.roleId), { reason });
        return;
      case "reorder_roles":
        await reorderRoles(step.order);
        return;
      case "create_channel": {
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
      }
      case "update_channel":
        await rest.patch(Routes.channel(step.channelId), {
          reason,
          body: {
            ...step.body,
            ...(step.parent !== undefined ? { parent_id: parentId(step.parent) } : {}),
            ...(step.overwrites ? { permission_overwrites: overwrites(step.overwrites) } : {}),
          },
        });
        return;
      case "delete_channel":
        await rest.delete(Routes.channel(step.channelId), { reason });
        return;
      case "update_guild":
        await rest.patch(Routes.guild(g), {
          reason,
          body: {
            ...step.body,
            ...Object.fromEntries(Object.entries(step.channels).map(([k, ref]) => [k, ref && channelId(ref)])),
          },
        });
        return;
      case "add_member_role":
        await rest.put(Routes.guildMemberRole(g, step.userId, step.roleId), { reason: why });
        return;
      case "remove_member_role":
        await rest.delete(Routes.guildMemberRole(g, step.userId, step.roleId), { reason: why });
        return;
      case "update_member": {
        const minutes = step.timeoutMinutes;
        const timeout =
          minutes === undefined ? {} : { communication_disabled_until: minutes && new Date(Date.now() + minutes * 60_000).toISOString() };
        await rest.patch(Routes.guildMember(g, step.userId), { reason: why, body: { ...step.body, ...timeout } });
        return;
      }
      case "kick_member":
        await rest.delete(Routes.guildMember(g, step.userId), { reason: why });
        return;
      case "ban_member":
        await rest.put(Routes.guildBan(g, step.userId), { reason: why, body: { delete_message_seconds: step.deleteMessageSeconds } });
        return;
      case "unban_member":
        await rest.delete(Routes.guildBan(g, step.userId), { reason: why });
        return;
      case "set_guild_image": {
        const value = step.url && (await fetchMedia(step.url, IMAGE_RULES[step.field])).dataUri;
        await rest.patch(Routes.guild(g), { reason, body: { [step.field]: value } });
        return;
      }
      case "create_invite": {
        const invite = (await rest.post(Routes.channelInvites(step.channelId), { reason, body: step.body })) as APIInvite;
        return { id: invite.code, output: `招待リンク: https://discord.gg/${invite.code}` };
      }
      case "delete_invite":
        await rest.delete(Routes.invite(step.code), { reason });
        return;
      case "create_webhook": {
        const hook = (await rest.post(Routes.channelWebhooks(step.channelId), { reason, body: { name: step.name } })) as APIWebhook;
        const url = `https://discord.com/api/webhooks/${hook.id}/${hook.token}`;
        if (!opts.notifyUserId) return { id: hook.id, output: "URLはサーバー設定 → 連携サービス → ウェブフック から確認してください" };
        try {
          await sendDm(opts.notifyUserId, `CordPilot: #${step.channel} に作成したウェブフック「${step.name}」のURLです。外部に漏らさないでください。\n${url}`);
          return { id: hook.id, output: "ウェブフックのURLをあなたのDMに送りました" };
        } catch {
          return { id: hook.id, output: "DMを送れなかったため、URLはサーバー設定 → 連携サービス → ウェブフック から確認してください" };
        }
      }
      case "delete_webhook":
        await rest.delete(Routes.webhook(step.webhookId), { reason });
        return;
      case "create_event": {
        const image = step.image && (await fetchMedia(step.image, IMAGE_RULES.event)).dataUri;
        const event = (await rest.post(Routes.guildScheduledEvents(g), { reason, body: { ...step.body, ...(image ? { image } : {}) } })) as {
          id: string;
        };
        return { id: event.id };
      }
      case "update_event": {
        const image = step.image === undefined ? undefined : step.image && (await fetchMedia(step.image, IMAGE_RULES.event)).dataUri;
        await rest.patch(Routes.guildScheduledEvent(g, step.eventId), {
          reason,
          body: { ...step.body, ...(image !== undefined ? { image } : {}) },
        });
        return;
      }
      case "delete_event":
        await rest.delete(Routes.guildScheduledEvent(g, step.eventId), { reason });
        return;
      case "create_emoji": {
        const { dataUri } = await fetchMedia(step.image, IMAGE_RULES.emoji);
        const emoji = (await rest.post(Routes.guildEmojis(g), { reason, body: { name: step.name, image: dataUri, roles: step.roles.map(roleId) } })) as {
          id: string;
        };
        return { id: emoji.id };
      }
      case "update_emoji":
        await rest.patch(Routes.guildEmoji(g, step.emojiId), {
          reason,
          body: { ...step.body, ...(step.roles ? { roles: step.roles.map(roleId) } : {}) },
        });
        return;
      case "delete_emoji":
        await rest.delete(Routes.guildEmoji(g, step.emojiId), { reason });
        return;
      case "create_sticker": {
        const img = await fetchMedia(step.image, IMAGE_RULES.sticker);
        const sticker = (await rest.post(Routes.guildStickers(g), {
          reason,
          files: [{ key: "file", name: `sticker.${img.format}`, data: img.data, contentType: `image/${img.format}` }],
          body: { name: step.name, description: step.description, tags: step.tags },
          appendToFormData: true,
        })) as { id: string };
        return { id: sticker.id };
      }
      case "update_sticker":
        await rest.patch(Routes.guildSticker(g, step.stickerId), { reason, body: step.body });
        return;
      case "delete_sticker":
        await rest.delete(Routes.guildSticker(g, step.stickerId), { reason });
        return;
      case "create_automod":
      case "update_automod": {
        const body = {
          ...step.body,
          actions: step.actions.map((a) => ({ type: a.type, metadata: { ...a.metadata, ...(a.channel ? { channel_id: channelId(a.channel) } : {}) } })),
          exempt_roles: step.exemptRoles.map(roleId),
          exempt_channels: step.exemptChannels.map(channelId),
        };
        if (step.op === "update_automod") {
          await rest.patch(Routes.guildAutoModerationRule(g, step.ruleId), { reason, body });
          return;
        }
        const rule = (await rest.post(Routes.guildAutoModerationRules(g), { reason, body })) as { id: string };
        return { id: rule.id };
      }
      case "delete_automod":
        await rest.delete(Routes.guildAutoModerationRule(g, step.ruleId), { reason });
        return;
      case "update_welcome_screen":
        await rest.patch(Routes.guildWelcomeScreen(g), {
          reason,
          body: {
            enabled: step.enabled,
            description: step.description,
            welcome_channels: step.channels.map((c) => ({ channel_id: channelId(c.channel), description: c.description, emoji_name: c.emoji })),
          },
        });
        return;
      case "update_onboarding": {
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
        return;
      }
      case "create_sound": {
        const { dataUri } = await fetchMedia(step.sound, IMAGE_RULES.sound);
        const sound = (await rest.post(Routes.guildSoundboardSounds(g), {
          reason,
          body: { name: step.name, sound: dataUri, volume: step.volume, emoji_name: step.emoji },
        })) as { sound_id: string };
        return { id: sound.sound_id };
      }
      case "update_sound":
        await rest.patch(Routes.guildSoundboardSound(g, step.soundId), { reason, body: step.body });
        return;
      case "delete_sound":
        await rest.delete(Routes.guildSoundboardSound(g, step.soundId), { reason });
        return;
      case "update_widget":
        await rest.patch(Routes.guildWidgetSettings(g), {
          reason,
          body: {
            ...(step.enabled !== undefined ? { enabled: step.enabled } : {}),
            ...(step.channel !== undefined ? { channel_id: step.channel && channelId(step.channel) } : {}),
          },
        });
        return;
      case "create_template": {
        const t = (await rest.post(Routes.guildTemplates(g), { reason, body: step.body })) as { code: string };
        return { id: t.code, output: `テンプレート: https://discord.new/${t.code}` };
      }
      case "sync_template":
        await rest.put(Routes.guildTemplate(g, step.code), { reason });
        return;
      case "delete_template":
        await rest.delete(Routes.guildTemplate(g, step.code), { reason });
        return;
      case "start_stage":
        await rest.post(Routes.stageInstances(), { reason, body: { channel_id: step.channelId, topic: step.topic, privacy_level: 2 } });
        return;
      case "end_stage":
        await rest.delete(Routes.stageInstance(step.channelId), { reason });
        return;
      case "create_thread": {
        const thread = (await rest.post(Routes.threads(step.channelId), { reason, body: step.body })) as APIChannel;
        if (step.message)
          await rest.post(Routes.channelMessages(thread.id), { body: { content: step.message, allowed_mentions: { parse: [] } } });
        return { id: thread.id };
      }
      case "update_thread":
        await rest.patch(Routes.channel(step.threadId), { reason, body: step.body });
        return;
      case "delete_thread":
        await rest.delete(Routes.channel(step.threadId), { reason });
        return;
      case "send_message": {
        const m = (await rest.post(Routes.channelMessages(step.channelId), { body: step.body })) as { id: string };
        return { id: m.id };
      }
      case "edit_message":
        await rest.patch(Routes.channelMessage(step.channelId, step.messageId), { body: step.body });
        return;
      case "delete_messages":
        if (step.bulk) await rest.post(Routes.channelBulkDelete(step.channelId), { reason, body: { messages: step.messageIds } });
        else for (const id of step.messageIds) await rest.delete(Routes.channelMessage(step.channelId, id), { reason });
        return;
      case "pin_message":
        await rest.put(Routes.channelMessagesPin(step.channelId, step.messageId), { reason });
        return;
      case "unpin_message":
        await rest.delete(Routes.channelMessagesPin(step.channelId, step.messageId), { reason });
        return;
      case "set_approval_mode":
        return;
      case "prune_members": {
        const res = (await rest.post(Routes.guildPrune(g), {
          reason: why,
          body: { days: step.days, ...(step.roles.length ? { include_roles: step.roles } : {}), compute_prune_count: true },
        })) as { pruned: number | null };
        return { output: `${res.pruned ?? step.count}人を整理しました` };
      }
      case "lockdown":
        if(!opts.lockdown)throw Error("ロック操作が利用できません")
        await opts.lockdown(step);return
      case "trap_notice":{
        const id=step.channelId==="new"?channelId({kind:"new",ref:"security-trap"}):step.channelId
        await rest.post(Routes.channelMessages(id),{body:{embeds:[{title:"投稿禁止 / Do not post here",description:"スパム対策用のチャンネルです。投稿すると利用が制限される場合があります。\nPosting here may restrict your access."}],allowed_mentions:{parse:[]}}})
        return
      }
      case "publish":
        if(!opts.publish)throw new Error("配信機能を利用できません");
        return opts.publish();
      case "staff_case":{
        if(!opts.saveCase)throw Error("記録できません")
        await opts.saveCase(step)
        if(step.dm&&step.entry.action==="warn"){
          try{await sendDm(step.entry.user,"CordPilot · "+g+" · 警告 / Warning (+"+step.entry.points+")\n"+step.entry.reason)}
          catch{return {output:"警告は記録されましたが、DMを送信できませんでした"}}
          return {output:"DMを送信しました"}
        }
        return
      }
      case "assign_ticket":
        if(!opts.assignTicket) throw new Error("担当を変更できません");
        await opts.assignTicket(step);
        return;
      case "review_member":
        if(!opts.reviewMember) throw new Error("参加を確認できません");
        await opts.reviewMember(step);
        return;
      case "post_panel": {
        const m = (await rest.post(Routes.channelMessages(step.channelId), { body: step.body })) as { id: string };
        postedPanels.set(step.panelKey, m.id);
        return { id: m.id };
      }
      case "update_panel":
        await rest.patch(Routes.channelMessage(step.channelId, step.messageId), { body: step.body });
        return;
      case "delete_panel_message":
        await rest.delete(Routes.channelMessage(step.channelId, step.messageId)).catch(() => {});
        return;
      case "set_module_config": {
        if (!opts.writeModuleConfig) throw new Error("設定を保存できません");
        const config = step.config as { verification?:{messageId?:string}; panels?: { key: string; messageId?: string }[] } | null;
        if(step.module==="community"&&config?.verification&&postedPanels.has("verify"))config.verification.messageId=postedPanels.get("verify")!
        for (const p of config?.panels ?? []) p.messageId = postedPanels.get(p.key) ?? p.messageId;
        if(step.module==="security"&&(config as {trap?:string})?.trap==="new"){
          await opts.writeModuleConfig(step.module,{...config,trap:channelId({kind:"new",ref:"security-trap"})})
        }else await opts.writeModuleConfig(step.module, config);
        return;
      }
      case "reorder_channels":
        await rest.patch(Routes.guildChannels(g), {
          reason,
          body: step.groups.flatMap((grp) => grp.channels.map((c, position) => ({ id: channelId(c), position }))),
        });
        return;
    }
  };

  for (const [index, step] of plan.steps.entries()) {
    try {
      results.push({ index, ok: true, ...(await run(step)) });
    } catch (e) {
      results.push({ index, ok: false, error: safeFailure(e) });
      return { ok: false, results };
    }
    try { await opts.onProgress?.(results) }
    catch { return {ok:false,results,error:"進捗の保存に失敗したため処理を停止しました"} }
  }
  return { ok: true, results };
}
