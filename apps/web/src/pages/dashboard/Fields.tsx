import { type T } from "../../i18n";
import { createContext, useContext, type ReactNode } from "react";
import type { ManagementData } from "../../api";
import { Button } from "../../components/ui";
export type Props = { data: ManagementData; id: string; t: T; plan: (value: unknown, kind?: string) => void };
export const Busy = createContext(false);
export function Toggle({
  title,
  description,
  checked,
  change,
}: {
  title: string;
  description: string;
  checked: boolean;
  change: (on: boolean) => void;
}) {
  return (
    <label className="setting-row">
      <span>
        <strong>{title}</strong>
        <small>{description}</small>
      </span>
      <input role="switch" type="checkbox" checked={checked} onChange={(e) => change(e.target.checked)} />
    </label>
  );
}
export function Group({
  title,
  description,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="group">
      <header>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </header>
      <div className="group-body">{children}</div>
    </section>
  );
}
export function Review({ t, disabled }: { t: T; disabled?: boolean }) {
  const busy = useContext(Busy);
  return <Button disabled={disabled}>{busy ? t("Preparing…") : t("Review changes")}</Button>;
}
export function SaveBar({ t, dirty, error, discard }: { t: T; dirty: boolean; error?: string; discard: () => void }) {
  if (!dirty)
    return error ? (
      <p role="status" className="notice warn mt-4">
        {error}
      </p>
    ) : null;
  return (
    <div className="pending-bar">
      <span role="status" className={error ? "text-warn" : undefined}>
        {error ?? t("Unsaved changes")}
      </span>
      <Button type="button" variant="ghost" onClick={discard}>
        {t("Discard")}
      </Button>
      <Review t={t} disabled={!!error} />
    </div>
  );
}
export function Channel({
  data,
  t,
  value,
  change,
  optional = false,
  announcement = false,
}: {
  data: ManagementData;
  t: T;
  value: string;
  change: (v: string) => void;
  optional?: boolean;
  announcement?: boolean;
}) {
  const channels = [...data.channels, ...data.categories.flatMap((c) => c.channels ?? [])].filter(
    (c) => c.type === "text" || ((optional || announcement) && c.type === "announcement"),
  );
  return (
    <select required={!optional} value={value} onChange={(e) => change(e.target.value)}>
      <option value="">{optional ? t("None") : t("Choose a channel")}</option>
      {value && !channels.some((c) => c.id === value) && (
        <option disabled value={value}>
          {t("Current")} · {value}
        </option>
      )}
      {channels.map((c) => (
        <option key={c.id} value={c.id}>
          # {c.name}
        </option>
      ))}
    </select>
  );
}

export function Checklist({
  items,
  selected,
  change,
}: {
  items: { id: string; name: string }[];
  selected: string[];
  change: (v: string[]) => void;
}) {
  return (
    <div className="checklist">
      {items.map((c) => (
        <label key={c.id} className="check">
          <input
            type="checkbox"
            checked={selected.includes(c.id)}
            onChange={(e) => change(e.target.checked ? [...selected, c.id] : selected.filter((x) => x !== c.id))}
          />
          {c.name}
        </label>
      ))}
    </div>
  );
}
