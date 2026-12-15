import { readAutomation, translate, type Automation, type Ctx } from "@cordpilot/core";
import { executions, guildCommands as commands } from "@cordpilot/db";
import { and, eq, lt } from "drizzle-orm";
import { ApplicationCommandOptionType, MessageFlags, type Guild, type ChatInputCommandInteraction } from "discord.js";
import { payload, run } from "./run";

export async function syncCommands(ctx: Ctx, g: Guild, c: Automation) {
  const guild = g.id;
  const wanted = c.commandsOn ? c.commands : [];
  const saved = await ctx.db.select().from(commands).where(eq(commands.guild, guild));
  if (!saved.length && !wanted.length) return;
  const live = await g.commands.fetch();
  for (const { name, id } of saved) {
    if (wanted.some((x) => x.name === name) && live.get(id)?.name === name) continue;
    if (live.get(id)?.name === name) await g.commands.delete(id);
    await ctx.db.delete(commands).where(and(eq(commands.guild, guild), eq(commands.id, id)));
  }
  for (const cmd of wanted) {
    const { name, description, argument } = cmd;
    const old = saved.find((x) => x.name === name && live.get(x.id)?.name === name);
    const options = argument
      ? [
          {
            type: ApplicationCommandOptionType.String as const,
            name: "text",
            description: translate(c.profile.language, "Input"),
            maxLength: 300,
            required: true,
          },
        ]
      : [];
    const signature = JSON.stringify([description, options]);
    if (old?.signature === signature) continue;
    if (!old && live.some((x) => x.name === name)) {
      await run(
        ctx,
        guild,
        "conflict:" + name + ":" + Math.floor(Date.now() / 86400000),
        "/" + name + " · conflict",
        async () => {
          throw Error("Command name taken");
        },
      );
      continue;
    }
    const body = { name, description, options };
    const item = old ? await g.commands.edit(old.id, body) : await g.commands.create(body);
    await ctx.db
      .insert(commands)
      .values({ guild, id: item.id, signature, name })
      .onConflictDoUpdate({ target: [commands.guild, commands.name], set: { id: item.id, signature } });
  }
}
async function limited(ctx: Ctx, guild: string, user: string, name: string, seconds: number) {
  if (!seconds) return false;
  const now = new Date();
  const [claim] = await ctx.db
    .insert(executions)
    .values({ guild, key: "cooldown:" + name + ":" + user, label: name, status: "cooldown", created: now })
    .onConflictDoUpdate({
      target: [executions.guild, executions.key],
      set: { created: now },
      setWhere: lt(executions.created, new Date(+now - seconds * 1000)),
    })
    .returning({ key: executions.key });
  return !claim;
}
export async function customCommand(ctx: Ctx, i: ChatInputCommandInteraction<"cached">) {
  const guild = i.guildId,
    name = i.commandName;
  const c = await readAutomation(ctx, guild);
  const cmd = c.commands.find((x) => x.name === name);
  const own = await ctx.db.query.guildCommands.findFirst({
    where: and(eq(commands.guild, guild), eq(commands.id, i.commandId), eq(commands.name, name)),
  });
  const denied =
    !c.commandsOn ||
    !cmd ||
    !own ||
    (cmd.channel && cmd.channel !== i.channelId) ||
    (cmd.role && !i.member.roles.cache.has(cmd.role));
  const error = denied
    ? c.profile.denied
    : (await limited(ctx, guild, i.user.id, name, cmd!.cooldown))
      ? c.profile.waiting
      : null;
  await run(ctx, guild, i.id, "/" + name + (error ? " · blocked" : ""), async () => {
    if (error || !cmd)
      return i.reply({
        content: error ?? c.profile.denied,
        flags: MessageFlags.Ephemeral,
        allowedMentions: { parse: [] },
      });
    return i.reply(
      payload(c, cmd.reply, {
        user: i.user.username,
        server: i.guild.name,
        count: String(i.guild.memberCount),
        arg: i.options.getString("text") ?? "",
      }),
    );
  });
}
