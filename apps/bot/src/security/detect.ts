import { createHash } from "node:crypto";
import type { Policy, Rule } from "@cordpilot/core";
type Sample = { at: number; id: string; channel?: string; hash?: string };
export class Windows {
  private records = new Map<string, Sample[]>();
  add(key: string, item: Sample, seconds: number) {
    const active = (this.records.get(key) ?? []).filter((x) => x.at > item.at - seconds * 1000 && x.id !== item.id);
    active.push(item);
    this.records.delete(key);
    if (this.records.size >= 20000) this.records.delete(this.records.keys().next().value!);
    this.records.set(key, active.slice(-500));
    return active;
  }
  sweep(now: number) {
    for (const [key, items] of this.records) if (items.at(-1)!.at < now - 300000) this.records.delete(key);
  }
}

function hosts(text: string) {
  const urls = text.match(/(?:https?:\/\/)?(?:[\p{L}\d-]+\.)+[\p{L}]{2,63}(?::\d+)?(?:\/[^\s<>]*)?/giu) ?? [];
  return urls.flatMap((s) => {
    try {
      return [new URL(/^https?:/i.test(s) ? s : "https://" + s)];
    } catch {
      return [];
    }
  });
}
export function messageRules(
  v: Policy,
  w: Windows,
  m: { guild: string; user: string; channel: string; id: string; text: string; mentions: number; at: number },
) {
  const rules: Rule[] = [];
  if (v.channels.includes(m.channel) || v.users.includes(m.user)) return { rules, recent: [] };
  const text = m.text
    .normalize("NFKC")
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .trim()
    .toLowerCase();
  const hash = text ? createHash("sha256").update(text).digest("hex") : undefined;
  const recent =
    v.spam !== "off" || v.clean
      ? w.add("m:" + m.guild + ":" + m.user, { at: m.at, id: m.id, channel: m.channel, hash }, v.seconds)
      : [];
  if (v.honeypot !== "off" && v.trap === m.channel) rules.push("honeypot");
  if (v.mentions !== "off" && m.mentions >= v.mentionCount) rules.push("mentions");
  if (
    v.spam !== "off" &&
    (recent.length >= v.burst || (hash && recent.filter((x) => x.hash === hash).length >= v.duplicates))
  )
    rules.push("spam");
  if (v.invite !== "off" || v.phishing !== "off") {
    const urls = hosts(text);
    if (
      v.invite !== "off" &&
      urls.some(
        (u) =>
          (/^(?:www\.)?discord\.gg$/.test(u.hostname) && u.pathname.length > 1) ||
          (/(^|\.)discord(?:app)?\.com$/.test(u.hostname) && u.pathname.startsWith("/invite/")),
      )
    )
      rules.push("invite");
    if (
      v.phishing !== "off" &&
      urls.some((u) => v.domains.some((d) => u.hostname === d || u.hostname.endsWith("." + d)))
    )
      rules.push("phishing");
  }
  return { rules, recent };
}
export function joinRules(
  v: Policy,
  w: Windows,
  guild: string,
  user: string,
  bot: boolean,
  created: number,
  at: number,
): Rule[] {
  if (v.users.includes(user)) return [];
  if (bot) return v.bots === "off" ? [] : ["bots"];
  const rules: Rule[] = [];
  if (v.raid !== "off" && w.add("j:" + guild, { at, id: user }, v.joinSeconds).length >= v.joins) rules.push("raid");
  if (v.young !== "off" && at - created < v.ageHours * 3600000) rules.push("young");
  return rules;
}
