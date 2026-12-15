import { Search, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { guildApi, type Directory } from "../../api";

type Row = Directory["members"][number];
const isId = (v: string) => /^\d{17,20}$/.test(v);

export function MemberPicker({ id, ja, value, change, label }: { id: string; ja: boolean; value: string; change: (user: string) => void; label: string }) {
  const list = useId();
  const [query, set] = useState("");
  const [rows, show] = useState<Row[]>([]);
  const [picked, pick] = useState<Row>();
  const [open, toggle] = useState(false);
  const [active, move] = useState(0);
  useEffect(() => {
    const q = query.trim();
    if (!q || isId(q)) return show([]);
    let live = true;
    const timer = setTimeout(
      () =>
        guildApi(id)
          .directory(q)
          .then(
            (r) => live && (show(r.members.slice(0, 8)), move(0)),
            () => live && show([]),
          ),
      250,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [id, query]);
  const choose = (row: Row) => {
    pick(row);
    change(row.id);
    set("");
    toggle(false);
  };
  if (value)
    return (
      <div className="member-chip">
        {picked?.id === value && <img src={picked.avatar} alt="" referrerPolicy="no-referrer" />}
        <span className="min-w-0 flex-1 truncate">
          {picked?.id === value ? <strong>{picked.name}</strong> : <span className="font-mono">{value}</span>}
          {picked?.id === value && <small className="text-muted"> @{picked.username}</small>}
        </span>
        <button
          type="button"
          aria-label={ja ? "選択を解除" : "Clear"}
          onClick={() => {
            pick(undefined);
            change("");
          }}
        >
          <X size={15} />
        </button>
      </div>
    );
  return (
    <div className="member-picker">
      <label className="search">
        <Search size={15} aria-hidden />
        <input
          role="combobox"
          aria-label={label}
          aria-expanded={open && rows.length > 0}
          aria-controls={list}
          placeholder={ja ? "名前で検索、またはDiscord IDを入力" : "Search by name or paste a Discord ID"}
          value={query}
          onFocus={() => toggle(true)}
          onBlur={() => toggle(false)}
          onChange={(e) => {
            set(e.target.value);
            toggle(true);
            if (isId(e.target.value.trim())) change(e.target.value.trim());
          }}
          onKeyDown={(e) => {
            if (!rows.length) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              move((i) => (i + (e.key === "ArrowDown" ? 1 : rows.length - 1)) % rows.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              choose(rows[active]!);
            }
          }}
        />
      </label>
      {open && rows.length > 0 && (
        <ul id={list} role="listbox" className="member-options">
          {rows.map((r, i) => (
            <li key={r.id} role="option" aria-selected={i === active} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(r)}>
              <img src={r.avatar} alt="" loading="lazy" referrerPolicy="no-referrer" />
              <strong className="truncate">{r.name}</strong>
              <small className="truncate text-muted">@{r.username}</small>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
