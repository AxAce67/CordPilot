import { useState } from "react";
import type { Editor } from "./Workflows";
import { Group, Toggle } from "./Fields";
import { Button } from "../../components/ui";
const MAX_LOBBIES = 5;
export function Voice({ c, data, patch, ja }: Editor) {
  type Lobby = (typeof c.lobbies)[number];
  const blank: Lobby = { lobby: "", limit: 0, name: ja ? "{user} の部屋" : "{user}'s room" };
  const edit = (at: number, value: Partial<Lobby>) =>
    patch({ lobbies: c.lobbies.map((l, i) => (i === at ? { ...l, ...value } : l)) });
  const voice = [...data.channels, ...data.categories.flatMap((x) => x.channels ?? [])].filter(
    (x) => x.type === "voice",
  );
  return (
    <>
      <Toggle
        title={ja ? "一時ボイスチャンネルを使う" : "Use temporary voice rooms"}
        description={
          ja
            ? "入口のボイスチャンネルに入ると、その人専用の部屋を作って移動させます。全員が抜けると部屋は削除されます。"
            : "Joining a lobby creates a personal room and moves the member there. Empty rooms are deleted."
        }
        checked={c.voiceOn}
        change={(voiceOn) => patch({ voiceOn, lobbies: voiceOn && !c.lobbies.length ? [blank] : c.lobbies })}
      />
      {c.lobbies.map((l, i) => (
        <Group
          key={i}
          title={
            <span className="flex items-center justify-between gap-3">
              {ja ? `入口 ${i + 1}` : `Lobby ${i + 1}`}
              <Button
                type="button"
                variant="ghost"
                onClick={() => patch({ lobbies: c.lobbies.filter((_, k) => k !== i) })}
              >
                {ja ? "削除" : "Remove"}
              </Button>
            </span>
          }
        >
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <label>
              {ja ? "入口のVC" : "Lobby"}
              <select required value={l.lobby} onChange={(e) => edit(i, { lobby: e.target.value })}>
                <option value="">—</option>
                {voice.map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ja ? "部屋を作るカテゴリ" : "Category for rooms"}
              <select value={l.category ?? ""} onChange={(e) => edit(i, { category: e.target.value || undefined })}>
                <option value="">{ja ? "入口と同じ" : "Same as the lobby"}</option>
                {data.categories.map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ja ? "部屋名（{user} は作った人の名前）" : "Room name ({user} is the owner)"}
              <input required maxLength={80} value={l.name} onChange={(e) => edit(i, { name: e.target.value })} />
            </label>
            <label>
              {ja ? "人数制限（0は無制限）" : "User limit (0 = unlimited)"}
              <input
                type="number"
                min={0}
                max={99}
                value={l.limit}
                onChange={(e) => edit(i, { limit: Number(e.target.value) })}
              />
            </label>
          </div>
        </Group>
      ))}
      {c.lobbies.length > 0 && c.lobbies.length < MAX_LOBBIES && (
        <Button type="button" variant="ghost" onClick={() => patch({ lobbies: [...c.lobbies, blank] })}>
          {ja ? "入口を追加" : "Add a lobby"}
        </Button>
      )}
      <p>
        {ja
          ? "部屋は入口の権限を引き継ぎます。部屋のオーナーは、部屋のチャットで名前・人数・入室制限・表示の切り替え、招待、退出、オーナーの移譲ができます。オーナーが抜けると、残っている人に引き継がれます。"
          : "Rooms copy the lobby's permissions. In the room's chat the owner can rename it, set a limit, lock or hide it, invite or remove people, and transfer it. When the owner leaves, someone still inside takes over."}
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
