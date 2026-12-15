import { useState } from "react";
import type { Editor } from "./Workflows";
import { Toggle } from "./Fields";
import { Button } from "../../components/ui";
export function Voice({ c, data, patch, ja }: Editor) {
  const v = c.voice ?? { lobby: "", limit: 0, name: ja ? "{user} の部屋" : "{user}'s room" };
  return (
    <>
      <Toggle
        title={ja ? "一時ボイスチャンネルを使う" : "Use temporary voice rooms"}
        description={
          ja
            ? "入口のボイスチャンネルに入ると、その人専用の部屋を作って移動させます。全員が抜けると部屋は削除されます。"
            : "Joining the lobby creates a personal room and moves the member there. Empty rooms are deleted."
        }
        checked={c.voiceOn}
        change={(voiceOn) => patch({ voiceOn, voice: voiceOn || v.lobby ? v : undefined })}
      />
      <label>
        {ja ? "入口のVC" : "Lobby"}
        <select
          required={c.voiceOn}
          value={v.lobby}
          onChange={(e) => patch({ voice: { ...v, lobby: e.target.value } })}
        >
          <option value="">—</option>
          {[...data.channels, ...data.categories.flatMap((x) => x.channels ?? [])]
            .filter((x) => x.type === "voice")
            .map((x) => (
              <option value={x.id} key={x.id}>
                {x.name}
              </option>
            ))}
        </select>
      </label>
      <label>
        {ja ? "部屋名" : "Room name"}
        <input
          required
          maxLength={80}
          value={v.name}
          onChange={(e) => patch({ voice: { ...v, name: e.target.value } })}
        />
      </label>
      <label>
        {ja ? "人数制限（0は無制限）" : "User limit (0 = unlimited)"}
        <input
          type="number"
          min={0}
          max={99}
          value={v.limit}
          onChange={(e) => patch({ voice: { ...v, limit: Number(e.target.value) } })}
        />
      </label>
      <p>
        {ja
          ? "入口の権限を引き継いで同じカテゴリに作成し、全員が退出すると削除します。部屋のチャットで名前、人数、入室制限、オーナーを変更できます。"
          : "Rooms copy lobby permissions and category and are deleted when empty. Use voice chat to rename, set limits, lock or transfer."}
      </p>
    </>
  );
}
export function Profile({ c, patch, ja }: Editor) {
  const [tooLarge, warn] = useState(false);
  const p = c.profile;
  const edit = (d: Partial<typeof p>) => patch({ profile: { ...p, ...d } });
  return (
    <div className="stack max-w-xl">
      <label>
        {ja ? "サーバーでの表示名" : "Server nickname"}
        <input
          maxLength={32}
          value={p.nick ?? ""}
          placeholder="CordPilot"
          onChange={(e) => edit({ nick: e.target.value || undefined })}
        />
      </label>
      <label>
        {ja ? "アイコン" : "Server avatar"} · PNG / JPEG / WebP ≤ 128 KB
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            warn(f.size > 131072);
            if (f.size > 131072) return;
            const reader = new FileReader();
            reader.onload = () => edit({ avatar: String(reader.result) });
            reader.readAsDataURL(f);
          }}
        />
      </label>
      {tooLarge && (
        <p role="alert" className="notice danger">
          {ja
            ? "画像が大きすぎます。128 KB以下の画像を選んでください。"
            : "That image is too large. Choose one up to 128 KB."}
        </p>
      )}
      {p.avatar && (
        <div className="flex gap-3">
          <img alt="" className="size-16 rounded-full" src={p.avatar} />
          <Button type="button" variant="ghost" onClick={() => edit({ avatar: undefined })}>
            {ja ? "画像を解除" : "Reset avatar"}
          </Button>
        </div>
      )}
      <label>
        {ja ? "自動化とコマンドのEmbed色" : "Workflow and command color"}
        <input type="color" value={p.color} onChange={(e) => edit({ color: e.target.value })} />
      </label>
      <label>
        {ja ? "コマンド・VCの言語" : "Commands and room language"}
        <select value={p.language} onChange={(e) => edit({ language: e.target.value as typeof p.language })}>
          <option value="ja">日本語</option>
          <option value="en">English</option>
        </select>
      </label>
      {(["denied", "waiting"] as const).map((k) => (
        <label key={k}>
          {k === "denied"
            ? ja
              ? "実行不可の案内"
              : "Access denied"
            : ja
              ? "クールダウン中の案内"
              : "Cooldown message"}
          <input required maxLength={250} value={p[k]} onChange={(e) => edit({ [k]: e.target.value })} />
        </label>
      ))}
    </div>
  );
}
