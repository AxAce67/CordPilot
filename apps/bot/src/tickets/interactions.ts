import {
  safeFailure,
  type StoredTicketType,
  type TicketsConfig,
  matchLang,
  translate,
  type Key,
  type Lang,
} from "@cordpilot/core";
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
  type Interaction,
  type ModalSubmitInteraction,
  type RepliableInteraction,
  type StringSelectMenuInteraction,
} from "discord.js";
import { ephemeral, notice, type Tone } from "../ui";
import { customId, parseCustomId, type TicketActionName } from "./logic";
import { memberAllow, UserFacingError, type Ticket, type TicketRuntime } from "./runtime";
import { closedDmView, closedView, PRIORITIES } from "./views";

async function say(i: RepliableInteraction, tone: Tone, content: string) {
  if (i.deferred || i.replied) await i.followUp(ephemeral(tone, content));
  else await i.reply(ephemeral(tone, content));
}

async function edit(i: RepliableInteraction, tone: Tone, content: string) {
  await i.editReply(notice(tone, content));
}

const modal = (id: string, title: string, inputs: TextInputBuilder[]) =>
  new ModalBuilder()
    .setCustomId(id)
    .setTitle(title.slice(0, 45))
    .addComponents(inputs.map((input) => new ActionRowBuilder<TextInputBuilder>().addComponents(input)));

export async function handleTicketInteraction(rt: TicketRuntime, i: Interaction): Promise<boolean> {
  if (!(i.isButton() || i.isStringSelectMenu() || i.isModalSubmit() || i.isChatInputCommand())) return false;
  const lang = matchLang(i.locale) ?? "en";
  try {
    if (i.isChatInputCommand()) {
      if (i.commandName !== "ticket" || !i.inCachedGuild()) return false;
      await command(rt, i, lang);
      return true;
    }
    const action = parseCustomId(i.customId);
    if (!action) return false;
    if (action.kind === "rate" && i.isButton()) await rate(rt, i, action.ticketId, action.rating);
    else if (action.kind === "ticket" && (action.action === "comment" || action.action === "commentForm"))
      await comment(rt, i, action.ticketId, lang);
    else if (!i.inCachedGuild()) return false;
    else if (action.kind === "open" && !i.isModalSubmit()) await open(rt, i, action.panel, action.type, lang);
    else if (action.kind === "select" && i.isStringSelectMenu())
      await open(rt, i, action.panel, i.values[0] ?? "", lang);
    else if (action.kind === "form" && i.isModalSubmit()) await submitForm(rt, i, action.panel, action.type, lang);
    else if (action.kind === "ticket") {
      const ticket = await rt.byId(action.ticketId);
      if (!ticket || ticket.guildId !== i.guildId)
        throw new UserFacingError(translate(lang, "This button is out of date. Please tell a server admin."));
      const reason = i.isModalSubmit() ? i.fields.getTextInputValue("reason").trim() || null : null;
      await act(rt, i, ticket, action.action, lang, reason);
    }
    return true;
  } catch (e) {
    if (!(e instanceof UserFacingError)) console.error("ticket interaction failed", safeFailure(e));
    const message =
      e instanceof UserFacingError ? e.message : translate(lang, "Something went wrong. Please try again later.");
    await (i.deferred && !i.replied ? edit(i, "danger", message) : say(i, "danger", message)).catch(() => {});
    return true;
  }
}

async function eligibility(
  rt: TicketRuntime,
  i: RepliableInteraction<"cached">,
  panelKey: string,
  typeKey: string,
  lang: Lang,
) {
  const config = await rt.config(i.guildId);
  if (!config?.enabled) throw new UserFacingError(translate(lang, "Tickets are not being accepted right now."));
  const panel = config.panels.find((p) => p.key === panelKey);
  const type = config.types.find((x) => x.key === typeKey);
  if (!panel || !type || !panel.types.includes(typeKey))
    throw new UserFacingError(translate(lang, "This button is out of date. Please tell a server admin."));
  const existing = await rt.openOf(i.guildId, i.user.id, typeKey);
  if (existing.length >= type.maxOpenPerUser)
    throw new UserFacingError(
      translate(lang, "You already have an open ticket. Please continue there: {channels}", {
        channels: existing.map((x) => `<#${x.channelId}>`).join(" "),
      }),
    );
  return { config, type };
}

async function open(
  rt: TicketRuntime,
  i: ButtonInteraction<"cached"> | StringSelectMenuInteraction<"cached">,
  panelKey: string,
  typeKey: string,
  lang: Lang,
) {
  const { config, type } = await eligibility(rt, i, panelKey, typeKey, lang);
  if (type.form.length)
    return i.showModal(
      modal(
        customId.form(panelKey, typeKey),
        type.label,
        type.form.map((f, n) =>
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
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  await createAndReply(rt, i, config, type, [], lang);
}

async function submitForm(
  rt: TicketRuntime,
  i: ModalSubmitInteraction<"cached">,
  panelKey: string,
  typeKey: string,
  lang: Lang,
) {
  const { config, type } = await eligibility(rt, i, panelKey, typeKey, lang);
  const answers = type.form.map((f, n) => ({ label: f.label, value: i.fields.getTextInputValue(`f${n}`) }));
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  await createAndReply(rt, i, config, type, answers, lang);
}

async function createAndReply(
  rt: TicketRuntime,
  i: RepliableInteraction<"cached">,
  config: TicketsConfig,
  type: StoredTicketType,
  answers: { label: string; value: string }[],
  lang: Lang,
) {
  const key = rt.lockKey(i.guildId, i.user.id);
  if (!rt.tryLock(key))
    return edit(i, "warning", translate(lang, "Your ticket is being created. Please wait a moment."));
  try {
    const channel = await rt.create(i.guild, i.member, config, type, answers);
    await edit(
      i,
      "success",
      translate(lang, "Your ticket is ready. Continue here: {channel}", { channel: `<#${channel.id}>` }),
    );
  } finally {
    rt.unlock(key);
  }
}

async function act(
  rt: TicketRuntime,
  i: RepliableInteraction<"cached">,
  ticket: Ticket,
  action: TicketActionName,
  lang: Lang,
  reason: string | null,
) {
  const config = await rt.config(i.guildId);
  const staff = rt.staff(i.member, config, ticket);
  const opener = ticket.openerId === i.user.id;
  const require = (ok: boolean, key: Key) => {
    if (!ok) throw new UserFacingError(translate(lang, key));
  };
  const ack = async () => {
    if (i.isMessageComponent() || (i.isModalSubmit() && i.isFromMessage())) await i.deferUpdate();
    else await i.deferReply({ flags: MessageFlags.Ephemeral });
  };
  const done = async () => {
    if (i.isChatInputCommand()) await edit(i, "success", translate(lang, "Done."));
  };

  switch (action) {
    case "claim":
      require(staff, "This is for staff only.");
      require(ticket.status === "open", "This ticket is closed.");
      if (ticket.claimedBy && ticket.claimedBy !== i.user.id)
        throw new UserFacingError(
          translate(lang, "{user} is already handling this ticket.", { user: `<@${ticket.claimedBy}>` }),
        );
      await ack();
      await rt.claim(ticket, i.user.id, config);
      return done();
    case "unclaim":
      require(staff &&
        (ticket.claimedBy === i.user.id ||
          i.member.permissions.has(PermissionFlagsBits.ManageGuild)), "This is for staff only.");
      await ack();
      await rt.claim(ticket, null, config);
      return done();
    case "priority": {
      require(staff, "This is for staff only.");
      const value = i.isStringSelectMenu() ? i.values[0] : undefined;
      if (!value || !PRIORITIES.includes(value as never)) return;
      await ack();
      return rt.setPriority(ticket, value as Ticket["priority"], config);
    }
    case "closeRequest":
      require(staff, "This is for staff only.");
      require(ticket.status === "open", "This ticket is closed.");
      await ack();
      await rt.requestClose(ticket, i.user.id, config);
      return done();
    case "resolved":
    case "notYet":
      require(opener, "Only the person who opened this ticket can answer.");
      require(ticket.status === "open", "This ticket is closed.");
      await ack();
      return rt.answerCloseRequest(ticket, action, config);
    case "close":
      require(staff || opener, "This is for staff only.");
      require(ticket.status === "open", "This ticket is closed.");
      if (i.isButton())
        return i.showModal(
          modal(customId.ticket("closeForm", ticket.id), translate(lang, "Close this ticket?"), [
            new TextInputBuilder()
              .setCustomId("reason")
              .setLabel(translate(lang, "Reason (optional)"))
              .setStyle(TextInputStyle.Paragraph)
              .setRequired(false)
              .setMaxLength(500),
          ]),
        );
      await ack();
      await rt.close(ticket, i.user.id, reason, config);
      return done();
    case "closeForm":
      require(staff || opener, "This is for staff only.");
      require(ticket.status === "open", "This ticket is closed.");
      await ack();
      return rt.close(ticket, i.user.id, reason, config);
    case "reopen":
      require(staff, "This is for staff only.");
      require(ticket.status === "closed", "This ticket is still open.");
      if (i.isButton()) await i.update(closedView(ticket, config, { reopenedBy: i.user.id }));
      else await ack();
      await rt.reopen(ticket, config);
      return done();
    case "delete":
      require(staff, "This is for staff only.");
      await say(i, "warning", translate(lang, "Deleting this ticket."));
      return rt.remove(ticket, config);
    case "transcript": {
      require(staff, "This is for staff only.");
      await i.deferReply({ flags: MessageFlags.Ephemeral });
      const channel = await rt.channelOf(ticket);
      if (!channel) throw new UserFacingError(translate(lang, "Something went wrong. Please try again later."));
      const file = await rt.transcriptFile(ticket, channel, i.guild, config);
      await i.editReply({ content: translate(lang, "Here is the transcript."), files: [file] });
      return;
    }
  }
}

async function rate(rt: TicketRuntime, i: ButtonInteraction, ticketId: string, rating: number) {
  const ticket = await rt.byId(ticketId);
  if (!ticket || ticket.openerId !== i.user.id || ticket.rating) return i.deferUpdate();
  const config = await rt.config(ticket.guildId);
  const updated = await rt.rate(ticket, rating, null, config);
  const guild = await i.client.guilds.fetch(ticket.guildId).catch(() => null);
  const fileName = i.message.attachments.first()?.name ?? null;
  await i.update(closedDmView(updated, config, guild?.name ?? "", fileName));
}

async function comment(rt: TicketRuntime, i: Interaction, ticketId: string, lang: Lang) {
  const ticket = await rt.byId(ticketId);
  if (!ticket || ticket.openerId !== i.user.id) return;
  const config = await rt.config(ticket.guildId);
  if (i.isButton())
    return i.showModal(
      modal(customId.ticket("commentForm", ticket.id), translate(lang, "Your feedback"), [
        new TextInputBuilder()
          .setCustomId("comment")
          .setLabel(translate(lang, "What went well or could be better (optional)"))
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMaxLength(500),
      ]),
    );
  if (!i.isModalSubmit() || !i.isFromMessage()) return;
  const updated = await rt.rate(ticket, null, i.fields.getTextInputValue("comment").trim(), config);
  const guild = await i.client.guilds.fetch(ticket.guildId).catch(() => null);
  await i.update(closedDmView(updated, config, guild?.name ?? "", i.message.attachments.first()?.name ?? null));
}

async function command(rt: TicketRuntime, i: ChatInputCommandInteraction<"cached">, lang: Lang) {
  const ticket = await rt.byChannel(i.channelId);
  if (!ticket || ticket.status === "deleted")
    throw new UserFacingError(translate(lang, "Use this command inside a ticket."));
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
  if (!rt.staff(i.member, config, ticket)) throw new UserFacingError(translate(lang, "This is for staff only."));
  const channel = i.channel;
  const shared = rt.langOf(config);
  if (sub === "add" || sub === "remove") {
    const user = i.options.getUser("user", true);
    if (channel instanceof ThreadChannel)
      await (sub === "add" ? channel.members.add(user.id) : channel.members.remove(user.id));
    else if (channel instanceof TextChannel && sub === "add")
      await channel.permissionOverwrites.edit(user.id, memberAllow());
    else if (channel instanceof TextChannel) await channel.permissionOverwrites.delete(user.id);
    await i.reply({
      content: translate(shared, sub === "add" ? "Added {user} to this ticket." : "Removed {user} from this ticket.", {
        user: `<@${user.id}>`,
      }),
      allowedMentions: { parse: [] },
    });
    return;
  }
  if (sub === "rename") {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const name = i.options.getString("name", true);
    await channel?.setName(name);
    await edit(i, "success", translate(lang, "Renamed to {name}.", { name }));
  }
}
