import type { Formatters } from "./context";

export const memberLines: Formatters<
  | "add_member_role"
  | "remove_member_role"
  | "update_member"
  | "kick_member"
  | "ban_member"
  | "unban_member"
  | "prune_members"
> = {
  add_member_role: ({ because }, s) => [`+ ロール付与「${s.role}」→ ${s.user}`, ...because(s.reason)],
  remove_member_role: ({ because }, s) => [`- ロール解除「${s.role}」← ${s.user}`, ...because(s.reason)],
  update_member: ({ channelNames, because }, s) => {
    const b = s.body;
    return [
      `~ メンバー変更 ${s.user}`,
      ...("nick" in b ? [`      ニックネーム: ${b.nick ?? "（リセット）"}`] : []),
      ...(s.timeoutMinutes !== undefined
        ? [`      タイムアウト: ${s.timeoutMinutes === null ? "解除" : `${s.timeoutMinutes}分`}`]
        : []),
      ...("mute" in b ? [`      サーバーミュート: ${b.mute}`] : []),
      ...("deaf" in b ? [`      スピーカーミュート: ${b.deaf}`] : []),
      ...("channel_id" in b
        ? [
            `      ボイス: ${b.channel_id ? `「${channelNames.get(b.channel_id as string) ?? b.channel_id}」へ移動` : "切断"}`,
          ]
        : []),
      ...because(s.reason),
    ];
  },
  kick_member: ({ because }, s) => [`- キック ${s.user}`, ...because(s.reason)],
  ban_member: ({ because }, s) => [
    `- BAN ${s.user}` +
      (s.deleteMessageSeconds ? `（直近${s.deleteMessageSeconds / 3600}時間のメッセージを削除）` : ""),
    ...because(s.reason),
  ],
  unban_member: ({ because }, s) => [`+ BAN解除 ${s.user}`, ...because(s.reason)],
  prune_members: ({ roleNames, because }, s) => [
    `- 非アクティブメンバーの整理: ${s.days}日以上活動のない${s.count}人をキック` +
      (s.roles.length
        ? `（ロール ${s.roles.map((r) => roleNames.get(r) ?? r).join(", ")} のみの人も対象）`
        : "（ロールなしの人のみ）"),
    ...because(s.reason),
  ],
};
