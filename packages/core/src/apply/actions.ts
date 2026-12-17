import { t } from "../i18n";
import { Routes, type APIChannel, type APIInvite, type APIWebhook } from "discord-api-types/v10";
import { fetchMedia } from "../media";
import { IMAGE_RULES, type Handlers } from "./context";

export const actionSteps: Handlers<
  | "create_invite"
  | "delete_invite"
  | "create_webhook"
  | "delete_webhook"
  | "create_event"
  | "update_event"
  | "delete_event"
  | "create_template"
  | "sync_template"
  | "delete_template"
  | "start_stage"
  | "end_stage"
  | "create_thread"
  | "update_thread"
  | "delete_thread"
  | "send_message"
  | "edit_message"
  | "delete_messages"
  | "end_poll"
  | "pin_message"
  | "unpin_message"
> = {
  create_invite: async ({ rest, reason }, step) => {
    const invite = (await rest.post(Routes.channelInvites(step.channelId), { reason, body: step.body })) as APIInvite;
    return { id: invite.code, output: t("Invite link: https://discord.gg/{code}", { code: invite.code }) };
  },
  delete_invite: async ({ rest, reason }, step) => {
    await rest.delete(Routes.invite(step.code), { reason });
  },
  create_webhook: async ({ rest, reason, opts, sendDm }, step) => {
    const hook = (await rest.post(Routes.channelWebhooks(step.channelId), {
      reason,
      body: { name: step.name },
    })) as APIWebhook;
    const url = `https://discord.com/api/webhooks/${hook.id}/${hook.token}`;
    if (!opts.notifyUserId)
      return { id: hook.id, output: t("Get the URL in Server Settings → Integrations → Webhooks") };
    try {
      await sendDm(
        opts.notifyUserId,
        t('CordPilot: here is the URL of the webhook "{name}" created in #{channel}. Keep it secret.\n{url}', {
          channel: step.channel,
          name: step.name,
          url,
        }),
      );
      return { id: hook.id, output: t("The webhook URL was sent to you by DM") };
    } catch {
      return {
        id: hook.id,
        output: t("The DM could not be sent. Get the URL in Server Settings → Integrations → Webhooks"),
      };
    }
  },
  delete_webhook: async ({ rest, reason }, step) => {
    await rest.delete(Routes.webhook(step.webhookId), { reason });
  },
  create_event: async ({ rest, g, reason }, step) => {
    const image = step.image && (await fetchMedia(step.image, IMAGE_RULES.event)).dataUri;
    const event = (await rest.post(Routes.guildScheduledEvents(g), {
      reason,
      body: { ...step.body, ...(image ? { image } : {}) },
    })) as {
      id: string;
    };
    return { id: event.id };
  },
  update_event: async ({ rest, g, reason }, step) => {
    const image =
      step.image === undefined ? undefined : step.image && (await fetchMedia(step.image, IMAGE_RULES.event)).dataUri;
    await rest.patch(Routes.guildScheduledEvent(g, step.eventId), {
      reason,
      body: { ...step.body, ...(image !== undefined ? { image } : {}) },
    });
  },
  delete_event: async ({ rest, g, reason }, step) => {
    await rest.delete(Routes.guildScheduledEvent(g, step.eventId), { reason });
  },
  create_template: async ({ rest, g, reason }, step) => {
    const template = (await rest.post(Routes.guildTemplates(g), { reason, body: step.body })) as { code: string };
    return { id: template.code, output: t("Template: https://discord.new/{code}", { code: template.code }) };
  },
  sync_template: async ({ rest, g, reason }, step) => {
    await rest.put(Routes.guildTemplate(g, step.code), { reason });
  },
  delete_template: async ({ rest, g, reason }, step) => {
    await rest.delete(Routes.guildTemplate(g, step.code), { reason });
  },
  start_stage: async ({ rest, reason }, step) => {
    await rest.post(Routes.stageInstances(), {
      reason,
      body: { channel_id: step.channelId, topic: step.topic, privacy_level: 2 },
    });
  },
  end_stage: async ({ rest, reason }, step) => {
    await rest.delete(Routes.stageInstance(step.channelId), { reason });
  },
  end_poll: async ({ rest }, step) => {
    await rest.post(Routes.expirePoll(step.channelId, step.messageId));
  },
  create_thread: async ({ rest, reason }, step) => {
    const thread = (await rest.post(Routes.threads(step.channelId), { reason, body: step.body })) as APIChannel;
    if (step.message)
      await rest.post(Routes.channelMessages(thread.id), {
        body: { content: step.message, allowed_mentions: { parse: [] } },
      });
    return { id: thread.id };
  },
  update_thread: async ({ rest, reason }, step) => {
    await rest.patch(Routes.channel(step.threadId), { reason, body: step.body });
  },
  delete_thread: async ({ rest, reason }, step) => {
    await rest.delete(Routes.channel(step.threadId), { reason });
  },
  send_message: async ({ rest }, step) => {
    const m = (await rest.post(Routes.channelMessages(step.channelId), { body: step.body })) as { id: string };
    return { id: m.id };
  },
  edit_message: async ({ rest }, step) => {
    await rest.patch(Routes.channelMessage(step.channelId, step.messageId), { body: step.body });
  },
  delete_messages: async ({ rest, reason }, step) => {
    if (step.bulk)
      await rest.post(Routes.channelBulkDelete(step.channelId), { reason, body: { messages: step.messageIds } });
    else for (const id of step.messageIds) await rest.delete(Routes.channelMessage(step.channelId, id), { reason });
  },
  pin_message: async ({ rest, reason }, step) => {
    await rest.put(Routes.channelMessagesPin(step.channelId, step.messageId), { reason });
  },
  unpin_message: async ({ rest, reason }, step) => {
    await rest.delete(Routes.channelMessagesPin(step.channelId, step.messageId), { reason });
  },
};
