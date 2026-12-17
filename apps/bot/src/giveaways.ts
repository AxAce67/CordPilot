import {
  pruneGiveaways,
  prunePolls,
  refreshGiveaway,
  safeFailure,
  settleGiveaways,
  t,
  toggleEntry,
  type Ctx,
} from "@cordpilot/core";
import { Events, MessageFlags, type Client, type Interaction } from "discord.js";

const SWEEP_MS = 15_000;
const DAY_MS = 86_400_000;
const REFRESH_MS = 5_000;

const refreshing = new Set<string>();

// Discord limits edits, so a rush of entries updates the number on the button once every few seconds.
function refreshSoon(ctx: Ctx, guild: string, id: string) {
  if (refreshing.has(id)) return;
  refreshing.add(id);
  setTimeout(() => {
    refreshing.delete(id);
    void refreshGiveaway(ctx, guild, id).catch((e) => console.error("giveaway not updated", safeFailure(e)));
  }, REFRESH_MS).unref();
}

export async function giveawayInteraction(ctx: Ctx, i: Interaction) {
  if (!i.isButton() || !i.customId.startsWith("giveaway:") || !i.inCachedGuild()) return false;
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  const id = i.customId.slice("giveaway:".length);
  const result = await toggleEntry(ctx, i.guildId, i.message.id, id, {
    id: i.user.id,
    roles: [...i.member.roles.cache.keys()],
    joinedAt: i.member.joinedTimestamp,
  });
  const text = {
    entered: () => t("You are in! Press the button again to leave."),
    left: () => t("You left the giveaway."),
    closed: () => t("This giveaway already ended"),
    role: () => t("Only members with {role} can enter.", { role: `<@&${result.role}>` }),
    days: () => t("Only members who joined at least {days} days ago can enter.", { days: result.days }),
  }[result.state]();
  await i.editReply({ content: text, allowedMentions: { parse: [] } });
  if (result.state === "entered" || result.state === "left") refreshSoon(ctx, i.guildId, id);
  return true;
}

export function giveaways(ctx: Ctx, client: Client) {
  let running = false;
  const sweep = async () => {
    if (running) return;
    running = true;
    await settleGiveaways(ctx)
      .catch((e) => console.error("giveaway sweep failed", safeFailure(e)))
      .finally(() => (running = false));
  };
  const prune = () =>
    void Promise.all([pruneGiveaways(ctx), prunePolls(ctx)]).catch(() => console.error("giveaways not pruned"));
  client.once(Events.ClientReady, () => {
    void sweep();
    prune();
    setInterval(() => void sweep(), SWEEP_MS).unref();
    setInterval(prune, DAY_MS).unref();
  });
}
