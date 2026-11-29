import type { StoredTicketType, TicketsConfig } from "@cordpilot/core";
import {
  ActionRowBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  TextChannel,
  TextInputBuilder,
  TextInputStyle,
  ThreadChannel,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type GuildMember,
  type Interaction,
  type ModalSubmitInteraction,
  type RepliableInteraction,
  type StringSelectMenuInteraction,
} from "discord.js";
import { langOf, t, type Lang } from "../i18n";
import { ephemeral, type Tone } from "../ui";
import { customId, parseCustomId, TICKET_MEMBER_ALLOW } from "./logic";
import { UserFacingError, type Ticket, type TicketRuntime } from "./runtime";

async function say(i: RepliableInteraction, tone: Tone, text: string) {
  const { flags: _f, ...body } = ephemeral(tone, text);
  if (i.deferred || i.replied) await i.followUp(ephemeral(tone, text));
  else await i.reply({ ...body, flags: MessageFlags.Ephemeral });
}

async function edit(i: RepliableInteraction, tone: Tone, text: string) {
  const { flags: _f, ...body } = ephemeral(tone, text);
  await i.editReply(body);
}

export async function handleTicketInteraction(rt: TicketRuntime, i: Interaction): Promise<boolean> {
  if (!i.inCachedGuild()) return false;
  const lang = langOf(i.locale);
  try {
    if (i.isChatInputCommand() && i.commandName === "ticket") return await command(rt, i, lang), true;
    if (!(i.isButton() || i.isStringSelectMenu() || i.isModalSubmit())) return false;
    const action = parseCustomId(i.customId);
    if (!action) return false;
    if (action.kind === "open" && !i.isModalSubmit()) await open(rt, i, action.panel, action.type, lang);
    else if (action.kind === "select" && i.isStringSelectMenu()) await open(rt, i, action.panel, i.values[0] ?? "", lang);
    else if (action.kind === "form" && i.isModalSubmit()) await submitForm(rt, i, action.panel, action.type, lang);
    else if (action.kind === "ticket") await ticketAction(rt, i, action.action, action.ticketId, lang);
    return true;
  } catch (e) {
    if (!(e instanceof UserFacingError)) console.error("ticket interaction failed", e);
    const text = e instanceof UserFacingError ? e.message : t(lang, "failed");
    await (i.isRepliable() && (i.deferred || i.replied) ? edit(i, "danger", text) : say(i as RepliableInteraction, "danger", text)).catch(() => {});
    return true;
  }
}

async function eligibility(rt: TicketRuntime, i: RepliableInteraction & { guildId: string }, panelKey: string, typeKey: string, lang: Lang) {
  const config = await rt.config(i.guildId);
  if (!config?.enabled) throw new UserFacingError(t(lang, "disabled"));
  const panel = config.panels.find((p) => p.key === panelKey);
  const type = config.types.find((x) => x.key === typeKey);
  if (!panel || !type || !panel.types.includes(typeKey)) throw new UserFacingError(t(lang, "stalePanel"));
  const existing = await rt.openOf(i.guildId, i.user.id, typeKey);
  if (existing.length >= type.maxOpenPerUser)
    throw new UserFacingError(t(lang, "alreadyOpen", { channels: existing.map((x) => `<#${x.channelId}>`).join(" ") }));
  return { config, type };
}

async function open(rt: TicketRuntime, i: ButtonInteraction<"cached"> | StringSelectMenuInteraction<"cached">, panelKey: string, typeKey: string, lang: Lang) {
  const { config, type } = await eligibility(rt, i, panelKey, typeKey, lang);
  if (type.form.length) {
    const modal = new ModalBuilder().setCustomId(customId.form(panelKey, typeKey)).setTitle(type.label.slice(0, 45));
    type.form.forEach((f, n) =>
      modal.addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId(`f${n}`)
            .setLabel(f.label)
            .setStyle(f.style === "paragraph" ? TextInputStyle.Paragraph : TextInputStyle.Short)
            .setRequired(f.required)
            .setMaxLength(f.maxLength ?? (f.style === "paragraph" ? 2000 : 200))
            .setPlaceholder(f.placeholder ?? ""),
        ),
      ),
    );
    return i.showModal(modal);
  }
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  await createAndReply(rt, i, config, type, [], lang);
}

async function submitForm(rt: TicketRuntime, i: ModalSubmitInteraction<"cached">, panelKey: string, typeKey: string, lang: Lang) {
  const { config, type } = await eligibility(rt, i, panelKey, typeKey, lang);
  const answers = type.form.map((f, n) => ({ label: f.label, value: i.fields.getTextInputValue(`f${n}`) }));
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  await createAndReply(rt, i, config, type, answers, lang);
}

async function createAndReply(rt: TicketRuntime, i: RepliableInteraction<"cached">, config: TicketsConfig, type: StoredTicketType, answers: { label: string; value: string }[], lang: Lang) {
  const key = rt.lockKey(i.guildId, i.user.id);
  if (!rt.tryLock(key)) return edit(i, "warning", t(lang, "busy"));
  try {
    const channel = await rt.create(i.guild, i.member, config, type, answers);
    await edit(i, "success", t(lang, "created", { channel: `<#${channel.id}>` }));
  } finally {
    rt.unlock(key);
  }
}

type TicketActionName = Parameters<typeof customId.ticket>[0];

async function ticketAction(rt: TicketRuntime, i: ButtonInteraction<"cached"> | StringSelectMenuInteraction<"cached"> | ModalSubmitInteraction<"cached">, action: TicketActionName, id: string, lang: Lang) {
  const ticket = await rt.byId(id);
  if (!ticket || ticket.guildId !== i.guildId) throw new UserFacingError(t(lang, "stalePanel"));
  await act(rt, i, ticket, action, lang, i.isModalSubmit() ? i.fields.getTextInputValue("reason") || null : null);
}

async function act(rt: TicketRuntime, i: RepliableInteraction<"cached">, ticket: Ticket, action: TicketActionName, lang: Lang, reason: string | null) {
  const config = await rt.config(i.guildId);
  const member = i.member as GuildMember;
  const staff = rt.staff(member, config, ticket);
  const opener = ticket.openerId === i.user.id;
  const needStaff = () => {
    if (!staff) throw new UserFacingError(t(lang, "notStaff"));
  };
  const needOpen = () => {
    if (ticket.status !== "open") throw new UserFacingError(t(lang, "ticketClosed"));
  };
  const shared = config?.language ?? lang;
  const ack = async () => {
    if (i.isMessageComponent() || (i.isModalSubmit() && i.isFromMessage())) await i.deferUpdate();
    else await i.deferReply({ flags: MessageFlags.Ephemeral });
  };
  const done = async () => {
    if (i.isChatInputCommand()) await edit(i, "success", "OK");
  };

  switch (action) {
    case "claim": {
      needStaff();
      needOpen();
      if (ticket.claimedBy && ticket.claimedBy !== i.user.id) throw new UserFacingError(t(lang, "alreadyClaimed", { user: `<@${ticket.claimedBy}>` }));
      await ack();
      await rt.claim(ticket, i.user.id, config);
      await i.channel?.send({ content: t(shared, "claimedNow", { user: `<@${i.user.id}>` }), allowedMentions: { parse: [] } });
      return done();
    }
    case "unclaim": {
      needStaff();
      if (ticket.claimedBy !== i.user.id && !member.permissions.has(PermissionFlagsBits.ManageGuild)) throw new UserFacingError(t(lang, "notStaff"));
      await ack();
      await rt.claim(ticket, null, config);
      await i.channel?.send({ content: t(shared, "unclaimedNow", { user: `<@${i.user.id}>` }), allowedMentions: { parse: [] } });
      return done();
    }
    case "closeRequest":
      needStaff();
      needOpen();
      await ack();
      await rt.requestClose(ticket, i.user.id, config);
      return done();
    case "resolved":
    case "notYet": {
      if (!opener) throw new UserFacingError(t(lang, "onlyOpener"));
      needOpen();
      if (i.isButton()) await i.update({ components: [] });
      if (action === "resolved") return rt.close(ticket, i.user.id, t(shared, "reasonResolved"), config);
      await rt.clearCloseRequest(ticket);
      await i.channel?.send({ content: t(shared, "notYetReply"), allowedMentions: { parse: [] } });
      return;
    }
    case "close": {
      if (!staff && !opener) throw new UserFacingError(t(lang, "notStaff"));
      needOpen();
      if (i.isButton()) {
        const modal = new ModalBuilder()
          .setCustomId(customId.ticket("closeForm", ticket.id))
          .setTitle(t(lang, "closeModalTitle"))
          .addComponents(
            new ActionRowBuilder<TextInputBuilder>().addComponents(
              new TextInputBuilder().setCustomId("reason").setLabel(t(lang, "closeReason")).setStyle(TextInputStyle.Paragraph).setRequired(false).setMaxLength(500),
            ),
          );
        return i.showModal(modal);
      }
      await ack();
      await rt.close(ticket, i.user.id, reason, config);
      return done();
    }
    case "closeForm":
      if (!staff && !opener) throw new UserFacingError(t(lang, "notStaff"));
      needOpen();
      await ack();
      return rt.close(ticket, i.user.id, reason, config);
    case "reopen":
      needStaff();
      if (ticket.status !== "closed") throw new UserFacingError(t(lang, "ticketOpenNow"));
      await ack();
      await rt.reopen(ticket, i.user.id, config);
      return done();
    case "delete":
      needStaff();
      await say(i, "warning", t(lang, "deletingNow"));
      return rt.remove(ticket, config);
    case "transcript": {
      needStaff();
      await i.deferReply({ flags: MessageFlags.Ephemeral });
      const channel = await rt.channelOf(ticket);
      if (!channel) throw new UserFacingError(t(lang, "failed"));
      const file = await rt.transcriptFile(ticket, channel, i.guild, config?.types.find((x) => x.key === ticket.typeKey));
      await i.editReply({ content: t(lang, "transcriptReady"), files: [file] });
      return;
    }
  }
}

async function command(rt: TicketRuntime, i: ChatInputCommandInteraction<"cached">, lang: Lang) {
  const ticket = await rt.byChannel(i.channelId);
  if (!ticket || ticket.status === "deleted") throw new UserFacingError(t(lang, "notTicket"));
  const sub = i.options.getSubcommand();
  const map: Record<string, TicketActionName> = {
    claim: "claim",
    unclaim: "unclaim",
    close: "close",
    closerequest: "closeRequest",
    reopen: "reopen",
    delete: "delete",
    transcript: "transcript",
  };
  if (map[sub]) return act(rt, i, ticket, map[sub]!, lang, i.options.getString("reason"));

  const config = await rt.config(i.guildId);
  if (!rt.staff(i.member, config, ticket)) throw new UserFacingError(t(lang, "notStaff"));
  const channel = i.channel;
  const shared = config?.language ?? lang;
  if (sub === "add" || sub === "remove") {
    const user = i.options.getUser("user", true);
    if (channel instanceof ThreadChannel) await (sub === "add" ? channel.members.add(user.id) : channel.members.remove(user.id));
    else if (channel instanceof TextChannel && sub === "add")
      await channel.permissionOverwrites.edit(user.id, Object.fromEntries(TICKET_MEMBER_ALLOW.map((p) => [Object.entries(PermissionFlagsBits).find(([, v]) => v === p)![0], true])));
    else if (channel instanceof TextChannel) await channel.permissionOverwrites.delete(user.id);
    await i.reply({ content: t(shared, sub === "add" ? "memberAdded" : "memberRemoved", { user: `<@${user.id}>` }), allowedMentions: { parse: [] } });
    return;
  }
  if (sub === "rename") {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const name = i.options.getString("name", true);
    if (channel) await channel.setName(name);
    await edit(i, "success", t(lang, "renamed", { name }));
  }
}
