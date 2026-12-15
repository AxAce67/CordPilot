import type { Automation, Ctx } from "@cordpilot/core";
import {
  GuildScheduledEventStatus as Status,
  PermissionFlagsBits as P,
  escapeMarkdown,
  type Guild,
  type GuildScheduledEvent,
} from "discord.js";
import { run } from "./run";

const MINUTE = 60_000;
const ANNOUNCE_WITHIN = 60 * MINUTE;
const REMIND_WITHIN = 10 * MINUTE;

type Settings = NonNullable<Automation["events"]>;
type Timing = { id: string; created: number; start: number };

/** The notices that are due now. Their keys make sure each one is posted once. */
export function dueNotices(settings: Settings, event: Timing, now: number) {
  if (event.start <= now) return [];
  const due: { key: string; minutes?: number }[] = [];
  if (settings.announce && now - event.created < ANNOUNCE_WITHIN) due.push({ key: `event:${event.id}` });
  for (const minutes of settings.reminders) {
    const at = event.start - minutes * MINUTE;
    if (at > event.created && at <= now && now - at < REMIND_WITHIN)
      due.push({ key: `event:${event.id}:${event.start}:${minutes}`, minutes });
  }
  return due;
}

// The announcement may be public while the event's channel is not.
function isPublic(g: Guild, event: GuildScheduledEvent) {
  if (!event.channelId) return true;
  return !!g.channels.cache.get(event.channelId)?.permissionsFor(g.roles.everyone)?.has(P.ViewChannel);
}

export async function notifyEvents(ctx: Ctx, g: Guild, c: Automation, now: Date) {
  const settings = c.events;
  if (!settings) return;
  const ja = c.profile.language === "ja";
  for (const event of g.scheduledEvents.cache.values()) {
    const start = event.scheduledStartTimestamp;
    if (event.status !== Status.Scheduled || !start || !isPublic(g, event)) continue;
    for (const { key, minutes } of dueNotices(settings, { id: event.id, created: event.createdTimestamp, start }, +now))
      await run(ctx, g.id, key, event.name.slice(0, 60), async () => {
        const channel = await g.channels.fetch(settings.channel);
        if (!channel?.isSendable()) throw Error("Unavailable destination");
        const time = Math.floor(start / 1000);
        const name = escapeMarkdown(event.name);
        const line = minutes
          ? ja
            ? `**${name}** は <t:${time}:R> に始まります。`
            : `**${name}** starts <t:${time}:R>.`
          : ja
            ? `新しいイベント：**${name}**（<t:${time}:F>）`
            : `New event: **${name}** (<t:${time}:F>)`;
        await channel.send({
          content: [settings.role && `<@&${settings.role}>`, line, event.url].filter(Boolean).join("\n"),
          allowedMentions: { roles: settings.role ? [settings.role] : [] },
        });
      });
  }
}
