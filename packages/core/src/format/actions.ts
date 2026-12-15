import type { Step } from "../plan";
import type { Formatters, Namer } from "./context";

const messageLines = (_: Namer, s: Step & { op: "send_message" | "edit_message" }) => {
  const embed = (s.body.embeds as { title?: string; description?: string }[] | undefined)?.[0];
  return [
    (s.op === "send_message" ? `+ メッセージ送信 #${s.channel}` : `~ メッセージ編集 ${s.summary}`) +
      ((s.body.allowed_mentions as { parse: string[] }).parse.length ? "（メンション通知あり）" : ""),
    ...(s.body.content ? [`      ${String(s.body.content).slice(0, 450)}`] : []),
    ...(embed ? [`      [埋め込み] ${embed.title ?? ""} ${embed.description?.slice(0, 120) ?? ""}`] : []),
  ];
};

const repeatLabel = (rule: unknown) => {
  const r = rule as { frequency: number; interval: number } | null;
  if (!r) return "なし";
  if (r.frequency === 2) return r.interval === 2 ? "隔週" : "毎週";
  return r.frequency === 3 ? "毎日" : "毎月";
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
  | "pin_message"
  | "unpin_message"
> = {
  create_invite: (_, s) => {
    const age = Number(s.body.max_age);
    const uses = Number(s.body.max_uses);
    return [
      `+ 招待リンク作成 #${s.channel}（期限: ${age ? `${age / 3600}時間` : "無期限"}、回数: ${uses || "無制限"}${s.body.temporary ? "、一時メンバー" : ""}）`,
    ];
  },
  delete_invite: (_, s) => [`- 招待リンク削除 ${s.code}`],
  create_webhook: (_, s) => [`+ ウェブフック作成「${s.name}」#${s.channel}`],
  delete_webhook: (_, s) => [`- ウェブフック削除「${s.name}」`],
  create_event: ({ channelNames }, s) => [
    `+ イベント作成「${s.name}」${s.body.scheduled_start_time}` +
      (s.body.scheduled_end_time ? ` 〜 ${s.body.scheduled_end_time}` : ""),
    ...(s.body.channel_id
      ? [`      場所: #${channelNames.get(s.body.channel_id as string) ?? s.body.channel_id}`]
      : []),
    ...(s.body.recurrence_rule ? [`      繰り返し: ${repeatLabel(s.body.recurrence_rule)}`] : []),
    ...(s.body.entity_metadata ? [`      場所: ${(s.body.entity_metadata as { location: string }).location}`] : []),
    ...(s.image ? [`      画像: ${s.image}`] : []),
  ],
  update_event: (_, s) => [
    `~ イベント変更「${s.name}」`,
    ...Object.entries(s.body).map(([k, v]) =>
      k === "recurrence_rule" ? `      繰り返し: ${repeatLabel(v)}` : `      ${k}: ${v}`,
    ),
    ...(s.image !== undefined ? [`      画像: ${s.image ?? "削除"}`] : []),
  ],
  delete_event: (_, s) => [`- イベント削除「${s.name}」`],
  create_template: (_, s) => [`+ テンプレート作成「${s.name}」`],
  sync_template: (_, s) => [`~ テンプレートを現在のサーバーに同期「${s.name}」`],
  delete_template: (_, s) => [`- テンプレート削除「${s.name}」`],
  start_stage: (_, s) => [`+ ステージ開始 #${s.channel}: ${s.topic}`],
  end_stage: (_, s) => [`- ステージ終了 #${s.channel}`],
  create_thread: (_, s) => [
    `+ スレッド作成「${s.name}」in #${s.channel}`,
    ...(s.message || (s.body.message as { content?: string } | undefined)?.content
      ? [`      最初のメッセージ: ${s.message ?? (s.body.message as { content: string }).content}`]
      : []),
  ],
  update_thread: (_, s) => [
    `~ スレッド変更「${s.name}」`,
    ...Object.entries(s.body).map(([k, v]) => `      ${k}: ${v}`),
  ],
  delete_thread: (_, s) => [`- スレッド削除「${s.name}」`],
  send_message: messageLines,
  edit_message: messageLines,
  delete_messages: (_, s) => [
    `- メッセージ削除 ${s.messageIds.length}件 in #${s.channel}`,
    ...s.summaries.map((x) => `      ${x}`),
  ],
  pin_message: (_, s) => [`+ ピン留め ${s.summary}`],
  unpin_message: (_, s) => [`- ピン留め解除 ${s.summary}`],
};
