import { localizations, type Key } from "@cordpilot/core";
import { SlashCommandBuilder, type Client, type LocalizationMap } from "discord.js";

interface Describable<B> {
  setName(name: string): B;
  setDescription(text: string): B;
  setDescriptionLocalizations(texts: LocalizationMap): B;
}

export const named = <B extends Describable<B>>(builder: B, name: string, description: Key) =>
  builder.setName(name).setDescription(description).setDescriptionLocalizations(localizations(description));

const ticket = named(new SlashCommandBuilder(), "ticket", "Manage this ticket")
  .setDMPermission(false)
  .addSubcommand((s) => named(s, "claim", "Claim this ticket"))
  .addSubcommand((s) => named(s, "unclaim", "Stop handling this ticket"))
  .addSubcommand((s) =>
    named(s, "close", "Close this ticket").addStringOption((o) => named(o, "reason", "Reason").setMaxLength(500)),
  )
  .addSubcommand((s) => named(s, "closerequest", "Ask the opener if it is resolved"))
  .addSubcommand((s) => named(s, "reopen", "Reopen this ticket"))
  .addSubcommand((s) => named(s, "delete", "Delete this ticket"))
  .addSubcommand((s) => named(s, "transcript", "Get the transcript"))
  .addSubcommand((s) =>
    named(s, "add", "Add a member to this ticket").addUserOption((o) => named(o, "user", "Member").setRequired(true)),
  )
  .addSubcommand((s) =>
    named(s, "remove", "Remove a member from this ticket").addUserOption((o) =>
      named(o, "user", "Member").setRequired(true),
    ),
  )
  .addSubcommand((s) =>
    named(s, "rename", "Rename this ticket").addStringOption((o) =>
      named(o, "name", "New name").setRequired(true).setMaxLength(100),
    ),
  );

export async function registerCommands(client: Client<true>) {
  await client.application.commands.set([ticket.toJSON()]);
}
