import { SlashCommandBuilder, type Client } from "discord.js";

const ja = (s: string) => ({ ja: s });

const ticket = new SlashCommandBuilder()
  .setName("ticket")
  .setDescription("Manage this ticket")
  .setDescriptionLocalizations(ja("このチケットを操作します"))
  .setDMPermission(false)
  .addSubcommand((s) =>
    s.setName("claim").setDescription("Take this ticket").setDescriptionLocalizations(ja("このチケットを担当します")),
  )
  .addSubcommand((s) =>
    s.setName("unclaim").setDescription("Stop handling this ticket").setDescriptionLocalizations(ja("担当をやめます")),
  )
  .addSubcommand((s) =>
    s
      .setName("close")
      .setDescription("Close this ticket")
      .setDescriptionLocalizations(ja("チケットをクローズします"))
      .addStringOption((o) =>
        o.setName("reason").setDescription("Reason").setDescriptionLocalizations(ja("理由")).setMaxLength(500),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName("closerequest")
      .setDescription("Ask the opener whether it is resolved")
      .setDescriptionLocalizations(ja("解決したか作成者に確認します")),
  )
  .addSubcommand((s) =>
    s
      .setName("reopen")
      .setDescription("Reopen this ticket")
      .setDescriptionLocalizations(ja("チケットを再オープンします")),
  )
  .addSubcommand((s) =>
    s.setName("delete").setDescription("Delete this ticket").setDescriptionLocalizations(ja("チケットを削除します")),
  )
  .addSubcommand((s) =>
    s
      .setName("transcript")
      .setDescription("Get the transcript")
      .setDescriptionLocalizations(ja("会話記録を取得します")),
  )
  .addSubcommand((s) =>
    s
      .setName("add")
      .setDescription("Add someone to this ticket")
      .setDescriptionLocalizations(ja("メンバーをチケットに追加します"))
      .addUserOption((o) =>
        o.setName("user").setDescription("Member").setDescriptionLocalizations(ja("メンバー")).setRequired(true),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName("remove")
      .setDescription("Remove someone from this ticket")
      .setDescriptionLocalizations(ja("メンバーをチケットから外します"))
      .addUserOption((o) =>
        o.setName("user").setDescription("Member").setDescriptionLocalizations(ja("メンバー")).setRequired(true),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName("rename")
      .setDescription("Rename this ticket")
      .setDescriptionLocalizations(ja("チケットの名前を変えます"))
      .addStringOption((o) =>
        o
          .setName("name")
          .setDescription("New name")
          .setDescriptionLocalizations(ja("新しい名前"))
          .setRequired(true)
          .setMaxLength(100),
      ),
  );

export async function registerCommands(client: Client<true>) {
  await client.application.commands.set([ticket.toJSON()]);
}
