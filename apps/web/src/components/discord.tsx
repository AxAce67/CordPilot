import { Markdown } from "./MessageText";
import { Hash, Lock, Volume2 } from "lucide-react";
import type { ReactNode } from "react";
import { Mark } from "./ui";

export const D = {
  bg: "#313338",
  sidebar: "#2b2d31",
  embed: "#2b2d31",
  text: "#dbdee1",
  strong: "#f2f3f5",
  muted: "#949ba4",
  added: "#4fd394",
} as const;

export function BotMessage({
  time,
  children,
  sender,
}: {
  time: string;
  children: ReactNode;
  sender?: { username: string; avatar_url?: string };
}) {
  return (
    <div className="flex gap-3 text-sm leading-[1.45]" style={{ color: D.text }}>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#ecebe6]">
        {sender?.avatar_url?.startsWith("https://") ? (
          <img
            referrerPolicy="no-referrer"
            className="size-10 rounded-full object-cover"
            alt=""
            src={sender.avatar_url}
          />
        ) : (
          <Mark className="size-6" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5">
          <span className="font-medium" style={{ color: D.strong }}>
            {sender?.username || "CordPilot"}
          </span>
          <span className="rounded-[3px] bg-[#5865f2] px-1 text-[10px] leading-[15px] font-semibold text-white">
            BOT
          </span>
          <span className="text-xs" style={{ color: D.muted }}>
            {time}
          </span>
        </p>
        <div className="mt-1 space-y-2">{children}</div>
      </div>
    </div>
  );
}

export interface EmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

export function Embed({
  color,
  title,
  description,
  fields = [],
  footer,
}: {
  color: string;
  title?: string;
  description?: string;
  fields?: EmbedField[];
  footer?: string;
}) {
  return (
    <div
      className="max-w-[460px] rounded-[4px] border-l-4 p-3 pr-4 text-[13.5px]"
      style={{ borderColor: color, background: D.embed }}
    >
      {title && (
        <p className="font-semibold" style={{ color: D.strong }}>
          {title}
        </p>
      )}
      {description && (
        <p className="mt-1.5 whitespace-pre-line">
          <Markdown text={description} />
        </p>
      )}
      {fields.length > 0 && (
        <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2.5">
          {fields.map((f) => (
            <div key={f.name} className={f.inline ? "" : "col-span-2"}>
              <dt className="font-semibold" style={{ color: D.strong }}>
                {f.name}
              </dt>
              <dd className="whitespace-pre-line">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {footer && (
        <p className="mt-2.5 text-[11.5px]" style={{ color: D.muted }}>
          {footer}
        </p>
      )}
    </div>
  );
}

const BUTTON_STYLES = {
  primary: "bg-[#5865f2]",
  secondary: "bg-[#4e5058]",
  success: "bg-[#248046]",
  danger: "bg-[#da373c]",
} as const;

export function DButton({
  style = "secondary",
  children,
}: {
  style?: keyof typeof BUTTON_STYLES;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex min-h-8 max-w-full items-center rounded-[3px] px-4 text-[13.5px] font-medium text-white transition ${BUTTON_STYLES[style]}`}
    >
      {children}
    </span>
  );
}

export function Buttons({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-2">{children}</div>;
}

export interface SidebarCategory {
  name: string;
  added?: boolean;
  channels: { name: string; voice?: boolean; locked?: boolean; added?: boolean }[];
}

export function ChannelSidebar({ categories }: { categories: SidebarCategory[] }) {
  return (
    <div className="h-full overflow-hidden text-[13.5px]" style={{ background: D.sidebar, color: D.muted }}>
      <div className="space-y-4 px-2 py-3">
        {categories.map((cat) => (
          <div key={cat.name} className={cat.added ? "animate-[appear_.5s_ease-out]" : ""}>
            <p
              className="px-2 pb-1 text-[11.5px] font-semibold tracking-wide uppercase"
              style={cat.added ? { color: D.added } : undefined}
            >
              {cat.name}
            </p>
            {cat.channels.map((ch) => {
              const Icon = ch.voice ? Volume2 : Hash;
              return (
                <div
                  key={ch.name}
                  className="flex items-center gap-1.5 rounded px-2 py-[5px]"
                  style={ch.added ? { background: "rgba(79,211,148,.1)", color: "#e6f7ee" } : undefined}
                >
                  <Icon className="size-4 shrink-0 opacity-70" />
                  <span className="truncate">{ch.name}</span>
                  {ch.locked && <Lock className="ml-auto size-3.5 opacity-60" />}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
