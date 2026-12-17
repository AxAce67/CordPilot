import { t } from "../i18n";
import type { Step } from "../plan";
import { fieldLine, type Formatters, type Namer } from "./context";

const messageLines = (_: Namer, s: Step & { op: "send_message" | "edit_message" }) => {
  const embed = (s.body.embeds as { title?: string; description?: string }[] | undefined)?.[0];
  return [
    (s.op === "send_message"
      ? `+ ${t("Send message #{channel}", { channel: s.channel })}`
      : `~ ${t("Edit message {summary}", { summary: s.summary })}`) +
      ((s.body.allowed_mentions as { parse: string[] }).parse.length ? t(" (sends mentions)") : ""),
    ...(s.body.content ? [`      ${String(s.body.content).slice(0, 450)}`] : []),
    ...(embed
      ? [
          `      ${t("[embed] {title} {text}", { title: embed.title ?? "", text: embed.description?.slice(0, 120) ?? "" })}`,
        ]
      : []),
  ];
};

const repeatLabel = (rule: unknown) => {
  const r = rule as { frequency: number; interval: number } | null;
  if (!r) return t("none");
  if (r.frequency === 2) return r.interval === 2 ? t("every 2 weeks") : t("weekly");
  return r.frequency === 3 ? t("daily") : t("monthly");
};

export const actionLines: Formatters<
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
  | "create_giveaway"
  | "end_giveaway"
  | "reroll_giveaway"
  | "delete_giveaway"
  | "create_poll"
  | "end_poll"
  | "set_level"
  | "delete_levels"
  | "pin_message"
  | "unpin_message"
> = {
  create_invite: (_, s) => {
    const age = Number(s.body.max_age);
    const uses = Number(s.body.max_uses);
    return [
      `+ ${t("Create invite #{channel} (expires: {age}, uses: {uses}{temporary})", { channel: s.channel, age: age ? t("{hours} h", { hours: age / 3600 }) : t("never"), uses: uses || t("unlimited"), temporary: s.body.temporary ? t(", temporary membership") : "" })}`,
    ];
  },
  delete_invite: (_, s) => [`- ${t("Delete invite {code}", { code: s.code })}`],
  create_webhook: (_, s) => [`+ ${t('Create webhook "{name}" #{channel}', { name: s.name, channel: s.channel })}`],
  delete_webhook: (_, s) => [`- ${t('Delete webhook "{name}"', { name: s.name })}`],
  create_event: ({ channelNames }, s) => [
    `+ ${t('Create event "{name}" {time}', { name: s.name, time: s.body.scheduled_start_time })}` +
      (s.body.scheduled_end_time ? ` 〜 ${s.body.scheduled_end_time}` : ""),
    ...(s.body.channel_id
      ? [
          `      ${t("Location: #{channel}", { channel: channelNames.get(s.body.channel_id as string) ?? s.body.channel_id })}`,
        ]
      : []),
    ...(s.body.recurrence_rule
      ? [`      ${t("Repeats: {repeat}", { repeat: repeatLabel(s.body.recurrence_rule) })}`]
      : []),
    ...(s.body.entity_metadata
      ? [`      ${t("Location: {location}", { location: (s.body.entity_metadata as { location: string }).location })}`]
      : []),
    ...(s.image ? [`      ${t("Image: {image}", { image: s.image })}`] : []),
  ],
  update_event: ({ channelNames }, s) => [
    `~ ${t('Change event "{name}"', { name: s.name })}`,
    ...Object.entries(s.body).flatMap(([k, v]) => {
      if (k === "recurrence_rule") return [`      ${t("Repeats: {repeat}", { repeat: repeatLabel(v) })}`];
      if (k === "channel_id")
        return v ? [`      ${t("Location: #{channel}", { channel: channelNames.get(v as string) ?? v })}`] : [];
      if (k === "entity_metadata")
        return v ? [`      ${t("Location: {location}", { location: (v as { location: string }).location })}`] : [];
      return k === "entity_type" || k === "privacy_level" ? [] : [fieldLine(k, v)];
    }),
    ...(s.image !== undefined ? [`      ${t("Image: {image}", { image: s.image ?? t("removed") })}`] : []),
  ],
  delete_event: (_, s) => [`- ${t('Delete event "{name}"', { name: s.name })}`],
  create_template: (_, s) => [`+ ${t('Create template "{name}"', { name: s.name })}`],
  sync_template: (_, s) => [`~ ${t('Sync template "{name}" with the current server', { name: s.name })}`],
  delete_template: (_, s) => [`- ${t('Delete template "{name}"', { name: s.name })}`],
  start_stage: (_, s) => [`+ ${t("Start stage #{channel}: {topic}", { channel: s.channel, topic: s.topic })}`],
  end_stage: (_, s) => [`- ${t("End stage #{channel}", { channel: s.channel })}`],
  create_thread: (_, s) => [
    `+ ${t('Create thread "{name}" in #{channel}', { name: s.name, channel: s.channel })}`,
    ...(s.message || (s.body.message as { content?: string } | undefined)?.content
      ? [
          `      ${t("First message: {message}", { message: s.message ?? (s.body.message as { content: string }).content })}`,
        ]
      : []),
  ],
  update_thread: (_, s) => [
    `~ ${t('Change thread "{name}"', { name: s.name })}`,
    ...Object.entries(s.body).map(([k, v]) => fieldLine(k, v)),
  ],
  delete_thread: (_, s) => [`- ${t('Delete thread "{name}"', { name: s.name })}`],
  send_message: messageLines,
  edit_message: messageLines,
  delete_messages: (_, s) => [
    `- ${t("Delete messages in #{channel}: {count}", { count: s.messageIds.length, channel: s.channel })}`,
    ...s.summaries.map((x) => `      ${x}`),
  ],
  create_giveaway: (_, s) => [
    `+ ${t("Start giveaway #{channel}: {prize}", { channel: s.channel, prize: s.prize })}`,
    ...(s.description ? [`      ${s.description.slice(0, 450)}`] : []),
    `      ${t("Ends: {time}", { time: s.ends })}`,
    `      ${t("Number of winners: {count}", { count: s.winners })}`,
    ...(s.role ? [`      ${t("Only for members with {role}", { role: "@" + s.role.name })}`] : []),
    ...(s.memberDays
      ? [`      ${t("Only for members who joined at least {days} days ago", { days: s.memberDays })}`]
      : []),
  ],
  end_giveaway: (_, s) => [`~ ${t("Draw the giveaway now: {prize}", { prize: s.prize })}`],
  reroll_giveaway: (_, s) => [
    `~ ${t("Draw another winner instead of {name}: {prize}", { name: s.name, prize: s.prize })}`,
  ],
  delete_giveaway: (_, s) => [`- ${t("Delete giveaway: {prize}", { prize: s.prize })}`],
  create_poll: (_, s) => {
    const poll = s.body as {
      question: { text: string };
      answers: { poll_media: { text: string } }[];
      duration: number;
      allow_multiselect: boolean;
    };
    return [
      `+ ${t("Create poll #{channel}: {question}", { channel: s.channel, question: poll.question.text })}`,
      ...poll.answers.map((a) => `      ${a.poll_media.text}`),
      `      ${t("Open for {hours} h", { hours: poll.duration })}`,
      ...(poll.allow_multiselect ? [`      ${t("Several answers allowed")}`] : []),
    ];
  },
  end_poll: (_, s) => [`~ ${t("End poll: {question}", { question: s.question })}`],
  set_level: (_, s) => [`~ ${t("Change level of {name}: {from} → {to}", { name: s.name, from: s.from, to: s.level })}`],
  delete_levels: () => [`- ${t("Delete the levels and XP of all members")}`],
  pin_message: (_, s) => [`+ ${t("Pin {summary}", { summary: s.summary })}`],
  unpin_message: (_, s) => [`- ${t("Unpin {summary}", { summary: s.summary })}`],
};
