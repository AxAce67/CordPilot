import { useEffect, useState } from "react";
import { guildApi, type TicketSettings } from "../../../api";
import { Button } from "../../../components/ui";
import { order, Order } from "./EmbedEditor";
import type { Control, Editor } from "./types";

function Ticket({
  id,
  ja,
  c,
  change,
}: {
  id: string;
  ja: boolean;
  c: Extract<Control, { type: "ticket" }>;
  change: (v: Control) => void;
}) {
  const [config, set] = useState<TicketSettings | null>();
  useEffect(() => {
    guildApi(id)
      .tickets()
      .then(set, () => set(null));
  }, [id]);
  return (
    <select
      aria-label={ja ? "受付" : "Panel"}
      value={c.panel ? c.panel + ":" + c.ticket : ""}
      onChange={(e) => {
        const [panel, ticket] = e.target.value.split(":");
        change({ ...c, panel: panel!, ticket: ticket! });
      }}
    >
      <option value="" disabled>
        {config?.panels.length
          ? ja
            ? "受付を選択"
            : "Choose a panel"
          : ja
            ? "先に受付を設定してください"
            : "Set up a panel first"}
      </option>
      {config?.panels.flatMap((p) =>
        p.types.map((t) => (
          <option key={p.key + ":" + t} value={p.key + ":" + t}>
            {p.title} · {config.types.find((x) => x.key === t)?.label ?? t}
          </option>
        )),
      )}
    </select>
  );
}

export function Controls({ id, ja, value, patch, data }: Editor) {
  const list = value.controls ?? [];
  const roles = data.roles.flatMap((r) => (r.id && data.assignable.includes(r.id) ? [{ name: r.name, id: r.id }] : []));
  const names = {
    link: ja ? "リンク" : "Link",
    role: ja ? "ロールの切替" : "Toggle role",
    agree: ja ? "規約に同意して付与" : "Accept rules & grant role",
    ticket: ja ? "チケット作成" : "Open ticket",
    menu: ja ? "ロール選択メニュー" : "Role menu",
  };
  const create = (type: Control["type"], label: string): Control => {
    switch (type) {
      case "link":
        return { type, label, url: "" };
      case "ticket":
        return { type, label, ticket: "", panel: "" };
      case "menu":
        return { type, label, roles: [] };
      default:
        return { type, label, role: "" };
    }
  };
  return (
    <div className="space-y-3">
      {list.map((c, i) => {
        const change = (next: Control) => patch({ controls: list.map((x, j) => (i === j ? next : x)) });
        return (
          <div className="space-y-2" key={i}>
            <div className="flex items-center gap-2">
              <select
                aria-label={ja ? "種類" : "Type"}
                value={c.type}
                onChange={(e) => change(create(e.target.value as Control["type"], c.label))}
              >
                {Object.entries(names).map(([k, v]) => (
                  <option key={k} value={k} disabled={!!value.sender && k !== "link"}>
                    {v}
                  </option>
                ))}
              </select>
              <Order
                ja={ja}
                index={i}
                count={list.length}
                move={(d) => patch({ controls: order(list, i, d) })}
                remove={() => patch({ controls: list.filter((_, j) => i !== j) })}
              />
            </div>
            <input
              placeholder={ja ? "表示名" : "Label"}
              value={c.label}
              maxLength={80}
              onChange={(e) => change({ ...c, label: e.target.value })}
            />
            {c.type === "link" && (
              <input
                type="url"
                placeholder="https://"
                value={c.url}
                onChange={(e) => change({ ...c, url: e.target.value })}
              />
            )}
            {c.type === "ticket" && <Ticket {...{ ja, id, c, change }} />}
            {"role" in c && (
              <select
                aria-label={ja ? "ロール" : "Role"}
                value={c.role}
                onChange={(e) => change({ ...c, role: e.target.value })}
              >
                <option value="" disabled>
                  {ja ? "ロールを選択" : "Choose a role"}
                </option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            )}
            {c.type === "menu" && (
              <div className="checklist">
                {roles.map((r) => (
                  <label key={r.id}>
                    <input
                      type="checkbox"
                      checked={c.roles.includes(r.id)}
                      onChange={(e) =>
                        change({
                          ...c,
                          roles: e.target.checked ? [...c.roles, r.id] : c.roles.filter((x) => x !== r.id),
                        })
                      }
                    />
                    {r.name}
                  </label>
                ))}
              </div>
            )}
          </div>
        );
      })}
      <Button
        type="button"
        size="sm"
        variant="secondary"
        disabled={list.length >= 5}
        onClick={() => patch({ controls: [...list, create("link", "")] })}
      >
        {ja ? "ボタン・メニューを追加" : "Add button or menu"}
      </Button>
    </div>
  );
}

export function Insert({
  id,
  ja,
  data,
  insert,
  remember,
}: { remember: (member: { id: string; username: string }) => void } & Pick<Editor, "id" | "ja" | "data"> & {
    insert: (s: string) => void;
  }) {
  const [query, set] = useState("");
  const [members, show] = useState<{ id: string; username: string }[]>([]);
  useEffect(() => {
    show([]);
    if (!query.trim()) return;
    let live = true;
    const timer = setTimeout(
      () =>
        guildApi(id)
          .members(query)
          .then(
            (rows) => {
              if (live) show(rows);
            },
            () => {},
          ),
      350,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [id, query]);
  return (
    <details className="w-full px-2 text-xs">
      <summary className="cursor-pointer py-1">{ja ? "メンション・チャンネル" : "Mentions & channels"}</summary>
      <div className="grid gap-2 pb-2">
        <input
          placeholder={ja ? "メンバーを検索" : "Search members"}
          value={query}
          onChange={(e) => set(e.target.value)}
        />
        {members.map((m) => (
          <button
            className="text-left"
            key={m.id}
            type="button"
            onClick={() => {
              remember(m);
              insert("<@" + m.id + ">");
              set("");
            }}
          >
            @{m.username}
          </button>
        ))}
        <select value="" aria-label={ja ? "挿入" : "Insert"} onChange={(e) => insert(e.target.value)}>
          <option value="" disabled>
            {ja ? "ロール・チャンネル" : "Roles & channels"}
          </option>
          {data.roles.map((r) => (
            <option key={r.id} value={"<@&" + r.id + ">"}>
              @{r.name}
            </option>
          ))}
          {[...data.channels, ...data.categories.flatMap((x) => x.channels ?? [])].map((c) => (
            <option key={c.id} value={"<#" + c.id + ">"}>
              #{c.name}
            </option>
          ))}
        </select>
      </div>
    </details>
  );
}
