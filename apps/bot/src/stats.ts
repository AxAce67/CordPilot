import { pruneCounts, recordCounts, type ActivityCount, type Ctx } from "@cordpilot/core";
import { voiceRooms } from "@cordpilot/db";
import { Events, type Client } from "discord.js";

const MINUTE = 60_000;

export class Counter {
  private counts = new Map<string, ActivityCount>();

  add({ guild, channel, messages, voiceMinutes }: ActivityCount) {
    const key = guild + ":" + channel;
    const row = this.counts.get(key) ?? { guild, channel, messages: 0, voiceMinutes: 0 };
    row.messages += messages;
    row.voiceMinutes += voiceMinutes;
    this.counts.set(key, row);
  }

  take() {
    const rows = [...this.counts.values()];
    this.counts.clear();
    return rows;
  }
}

/** Counts messages and minutes in voice per channel. Returns a function that saves what is still in memory. */
export function measure(ctx: Ctx, client: Client) {
  const counter = new Counter();

  client.on(Events.MessageCreate, (m) => {
    if (!m.inGuild() || m.author.bot || m.webhookId || m.system) return;
    const channel = (m.channel.isThread() && m.channel.parentId) || m.channelId;
    counter.add({ guild: m.guildId, channel, messages: 1, voiceMinutes: 0 });
  });

  const flush = async () => {
    const rows = counter.take();
    if (!rows.length) return;
    try {
      // Temporary rooms disappear, so their use counts for the lobby they came from.
      const rooms = await ctx.db.select({ channel: voiceRooms.channel, lobby: voiceRooms.lobby }).from(voiceRooms);
      const lobby = new Map(rooms.map((r) => [r.channel, r.lobby]));
      const merged = new Counter();
      for (const row of rows) merged.add({ ...row, channel: lobby.get(row.channel) ?? row.channel });
      await recordCounts(ctx, merged.take());
    } catch {
      rows.forEach((row) => counter.add(row));
      console.error("activity counts not saved");
    }
  };

  const sample = () => {
    for (const g of client.guilds.cache.values())
      for (const v of g.voiceStates.cache.values())
        if (v.channelId && v.channelId !== g.afkChannelId && !v.member?.user.bot)
          counter.add({ guild: g.id, channel: v.channelId, messages: 0, voiceMinutes: 1 });
  };

  client.once(Events.ClientReady, () => {
    setInterval(() => {
      sample();
      void flush();
    }, MINUTE).unref();
    const prune = () => void pruneCounts(ctx).catch(() => console.error("activity counts not pruned"));
    prune();
    setInterval(prune, 24 * 60 * MINUTE).unref();
  });
  return flush;
}
