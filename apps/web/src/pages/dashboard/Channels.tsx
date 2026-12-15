import { useI18n } from "../../i18n";
import {
  Hash,
  Volume2,
  Megaphone,
  MessagesSquare,
  Radio,
  Search,
  ChevronDown,
  LockKeyhole,
  Eye,
  Check,
  X,
} from "lucide-react";
import { useState, useRef, useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { ManagementData } from "../../api";

export function channelGroups(data: ManagementData) {
  return [
    { id: "", name: "", channels: data.channels },
    ...data.categories.map((c) => ({ id: c.id!, name: c.name, channels: c.channels ?? [] })),
  ];
}

export function ChannelIcon({ type }: { type?: string }) {
  const Icon =
    type === "voice"
      ? Volume2
      : type === "announcement"
        ? Megaphone
        : type === "forum"
          ? MessagesSquare
          : type === "stage"
            ? Radio
            : Hash;
  return <Icon size={18} strokeWidth={1.8} aria-hidden />;
}
export function AccessIcon({ mode, ja }: { mode?: string; ja: boolean }) {
  if (!mode || mode === "open") return null;
  const Icon = mode === "private" ? LockKeyhole : Eye;
  const label =
    mode === "private" ? (ja ? "非公開" : "Private") : ja ? "投稿・接続制限" : "Posting or connection restricted";
  return (
    <span title={"@everyone · " + label}>
      <Icon size={14} aria-label={label} />
    </span>
  );
}
export function Dialog({
  title,
  children,
  close,
  drawer = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  drawer?: boolean;
}) {
  const { lang } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector("input")?.focus();
    return () => el.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      aria-label={title}
      className={"cp-dialog" + (drawer ? " drawer" : "")}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <div className="flex items-center justify-between px-4 pt-3">
          <strong>{title}</strong>
          <button type="button" className="p-2" aria-label={lang === "ja" ? "閉じる" : "Close"} onClick={close}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}
export function Filter({ q, set, label }: { q: string; set: (v: string) => void; label: string }) {
  return (
    <div className="cp-filter">
      <Search size={16} />
      <input
        type="search"
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            const dialog = e.currentTarget.closest("dialog");
            if (dialog) {
              e.preventDefault();
              dialog.querySelector<HTMLElement>(".cp-list a,.cp-list button")?.click();
            }
          }
        }}
        aria-label={label}
        placeholder={label}
        value={q}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  );
}
export function ChannelPicker({
  data,
  ja,
  value,
  change,
  all,
  empty,
  announcement,
  extra,
}: {
  data: ManagementData;
  ja: boolean;
  value: string;
  change: (id: string) => void;
  all?: boolean;
  empty?: string;
  announcement?: boolean;
  extra?: [string, string];
}) {
  const [open, show] = useState(false);
  const [q, set] = useState("");
  const groups = channelGroups(data);
  const current = groups.flatMap((g) => g.channels).find((c) => c.id === value);
  const title = ja ? "チャンネルを選択" : "Select a channel";
  function pick(id: string) {
    change(id);
    show(false);
  }
  const matches = groups
    .map((g) => ({
      ...g,
      channels: g.channels.filter(
        (c) =>
          (all || c.type === "text" || (announcement && c.type === "announcement")) &&
          (g.name + " #" + c.name).toLowerCase().includes(q.trim().toLowerCase()),
      ),
    }))
    .filter((g) => g.channels.length);
  return (
    <>
      <button
        className="cp-picker"
        aria-haspopup="dialog"
        aria-expanded={open}
        type="button"
        onClick={() => {
          set("");
          show(true);
        }}
      >
        {current && <ChannelIcon type={current.type} />}
        <span className="truncate">
          {current?.name ?? (extra && extra[0] === value ? extra[1] : value || empty || title)}
        </span>
        <ChevronDown size={15} className="ml-auto" />
      </button>
      {open && (
        <Dialog close={() => show(false)} title={title}>
          <Filter q={q} set={set} label={ja ? "名前で検索" : "Find a channel"} />
          <div className="cp-list">
            {!q && empty && (
              <button type="button" aria-pressed={!value} onClick={() => pick("")}>
                {empty}
                {!value && <Check size={16} className="ml-auto" />}
              </button>
            )}
            {!q && extra && (
              <button type="button" aria-pressed={value === extra[0]} onClick={() => pick(extra[0])}>
                {extra[1]}
                {value === extra[0] && <Check size={16} className="ml-auto" />}
              </button>
            )}
            {matches.map((g) => (
              <div key={g.id}>
                {g.name && <h3>{g.name}</h3>}
                {g.channels.map((c) => (
                  <button type="button" key={c.id} onClick={() => pick(c.id!)} aria-pressed={c.id === value}>
                    <ChannelIcon type={c.type} />
                    <span className="truncate">{c.name}</span>
                    <AccessIcon mode={data.everyone?.[c.id!]} ja={ja} />
                    {value === c.id && <Check size={16} className="ml-auto" />}
                  </button>
                ))}
              </div>
            ))}
            {!matches.length && <p>{ja ? "該当するチャンネルはありません" : "No matching channels"}</p>}
          </div>
        </Dialog>
      )}
    </>
  );
}
