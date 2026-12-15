import { lookup, type Key, type T } from "../../i18n";
import { MemberPicker } from "./MemberPicker";
import { Check, Minus, X, Eye, TriangleAlert } from "lucide-react";
import { useSearchParams } from "react-router";

import { useState, useRef, useEffect } from "react";
import { guildApi } from "../../api";
import { Button } from "../../components/ui";
import { Review, type Props } from "./Fields";
import { Dialog, ChannelPicker, channelGroups, ChannelIcon } from "./Channels";
export function Permissions(props: Props) {
  const [params] = useSearchParams();
  return <Access key={params.toString()} {...props} params={params} />;
}
function Access({ data, id, t, plan, params }: Props & { params: URLSearchParams }) {
  const [preview, show] = useState<"role" | "member">();
  const focus = data.roles.find((r) => r.id === params.get("role"))?.id;
  const selected = channelGroups(data)
    .flatMap((g) => g.channels)
    .find((c) => c.id === params.get("channel"))?.id;
  const [a, left] = useState(focus ?? (selected ? id : (data.roles[0]?.id ?? id))),
    [b, right] = useState(selected ? (data.roles[0]?.id ?? id) : id);
  const [channel, select] = useState(selected ?? ""),
    [member, enter] = useState("");
  const [result, set] = useState<[string[], string[]]>();
  const [loading, wait] = useState(false);
  const request = useRef(0);
  const [error, fail] = useState(false);
  const roles = [{ id, name: "@everyone" }, ...data.roles].map((r) => (
    <option key={r.id} value={r.id}>
      {r.name}
    </option>
  ));
  const role = data.roles.find((r) => r.id === a);
  const query = async () => {
    fail(false);
    set(undefined);
    const version = ++request.current;
    wait(true);
    try {
      const bits = await guildApi(id).inspect({
        left: a,
        channel: channel || undefined,
        ...(member ? { member } : { role: b }),
      });
      if (version === request.current) set(bits);
    } catch {
      if (version === request.current) fail(true);
    } finally {
      if (version === request.current) wait(false);
    }
  };
  return (
    <div className="stack">
      <form
        className="compare-form"
        onChange={() => {
          request.current++;
          set(undefined);
          fail(false);
          wait(false);
        }}
        onSubmit={(e) => {
          e.preventDefault();
          void query();
        }}
      >
        <h2>{t("Compare permissions")}</h2>
        <div className="split">
          <label>
            {t("Role A")}
            <select value={a} onChange={(e) => left(e.target.value)}>
              {roles}
            </select>
          </label>
          <label>
            {t("Role B")}
            <select value={b} disabled={!!member} onChange={(e) => right(e.target.value)}>
              {roles}
            </select>
          </label>
          <label>
            {t("Scope")}
            <ChannelPicker
              data={data}
              t={t}
              value={channel}
              all
              empty={t("Whole server")}
              change={(v) => {
                select(v);
                request.current++;
                set(undefined);
                fail(false);
                wait(false);
              }}
            />
          </label>
          <div className="field">
            <span>{t("Compare with a member instead of B")}</span>
            <MemberPicker id={id} t={t} value={member} change={enter} label={t("Member to compare")} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => show("role")}>
            <Eye size={16} />
            {t("View as A")}
          </Button>
          {member && (
            <Button
              type="button"
              disabled={!/^\d{17,20}$/.test(member)}
              variant="secondary"
              onClick={() => show("member")}
            >
              {t("View as member")}
            </Button>
          )}
          <Button disabled={loading}>{loading ? t("Comparing…") : t("Compare effective permissions")}</Button>
        </div>
      </form>
      {preview && (
        <ViewAs
          {...{ id, data, t }}
          role={a}
          member={preview === "member" ? member : ""}
          close={() => show(undefined)}
        />
      )}
      {error && <p role="alert">{t("Could not load permissions")}</p>}
      {result && <Comparison data={data} t={t} result={result} />}
      {channel ? (
        <ChannelAccess key={channel + ":" + a} channel={channel} role={a} data={data} t={t} plan={plan} />
      ) : (
        role && (
          <form
            key={a}
            onSubmit={(e) => {
              e.preventDefault();
              plan({
                roles: [
                  { id: role.id, name: role.name, permissions: new FormData(e.currentTarget).getAll("permission") },
                ],
              });
            }}
          >
            <h2>
              {role.name} · {t("Base permissions")}
            </h2>
            <div className="checklist">
              {data.permissions.map((p) => (
                <label key={p}>
                  <input type="checkbox" name="permission" value={p} defaultChecked={role.permissions?.includes(p)} />
                  <PermissionName name={p} t={t} dangerous={data.dangerous?.includes(p)} />
                </label>
              ))}
            </div>
            <Review t={t} />
          </form>
        )
      )}
    </div>
  );
}

const channelFlags = [
  "ViewChannel",
  "ReadMessageHistory",
  "SendMessages",
  "AddReactions",
  "AttachFiles",
  "EmbedLinks",
  "SendMessagesInThreads",
  "Connect",
  "Speak",
  "ManageMessages",
  "ManageChannels",
];
function ChannelAccess({ channel, role, data, t, plan }: Omit<Props, "id"> & { channel: string; role: string }) {
  const current = data.overrides[channel]?.find((o) => o.role === role);
  const flags = data.permissions.filter((p) => channelFlags.includes(p));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const collect = (value: "allow" | "deny") =>
          data.permissions.filter((p) => (f.has(p) ? f.get(p) === value : current?.[value].includes(p)));
        plan({ channel, role, allow: collect("allow"), deny: collect("deny") }, "access");
      }}
    >
      <h2>{t("Channel overrides for role A")}</h2>
      <p className="text-muted">{t("Custom overrides can break category permission sync.")}</p>
      <div className="override-labels">
        <span>{t("Permission")}</span>
        <span>{t("Deny")}</span>
        <span>{t("Inherit")}</span>
        <span>{t("Allow")}</span>
      </div>
      <div>
        {flags.map((p) => (
          <Override
            dangerous={data.dangerous?.includes(p)}
            key={p}
            t={t}
            name={p}
            initial={current?.allow.includes(p) ? "allow" : current?.deny.includes(p) ? "deny" : "inherit"}
          />
        ))}
      </div>
      <Review t={t} />
    </form>
  );
}

function Comparison({ data, t, result: [a, b] }: Pick<Props, "data" | "t"> & { result: [string[], string[]] }) {
  const [all, show] = useState(false);
  const differences = data.permissions.filter((p) => a.includes(p) !== b.includes(p));
  const list = all ? data.permissions : differences;
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>{t("Effective permissions")}</h2>
        <div className="switcher">
          <button aria-pressed={!all} onClick={() => show(false)}>
            {t("Differences")} · {differences.length}
          </button>
          <button aria-pressed={all} onClick={() => show(true)}>
            {t("All")} · {data.permissions.length}
          </button>
        </div>
      </div>
      {list.length === 0 ? (
        <p role="status">{t("Both have the same permissions.")}</p>
      ) : (
        <div className="checklist">
          <table className="w-full table-fixed text-left">
            <thead className="sticky top-0 bg-surface-2">
              <tr>
                <th className="p-3">{t("Permission")}</th>
                <th className="w-16 text-center">A</th>
                <th className="w-16 text-center">B</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p} className="border-t border-border">
                  <th scope="row" className="p-3 font-normal">
                    {p}
                  </th>
                  {[a, b].map((bits, i) => (
                    <td key={i} className={"text-center " + (bits.includes(p) ? "font-semibold" : "text-muted")}>
                      {bits.includes(p) ? t("Yes") : t("No")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
const names: Record<string, Key> = {
  CreateInstantInvite: "Create invite",
  KickMembers: "Kick members",
  BanMembers: "Ban members",
  Administrator: "Administrator",
  ManageChannels: "Manage channels",
  ManageGuild: "Manage server",
  AddReactions: "Add reactions",
  ViewAuditLog: "View audit log",
  PrioritySpeaker: "Priority speaker",
  Stream: "Video and screen share",
  ViewChannel: "View channel",
  SendMessages: "Send messages",
  SendTTSMessages: "Send text-to-speech messages",
  ManageMessages: "Manage messages",
  EmbedLinks: "Embed links",
  AttachFiles: "Attach files",
  ReadMessageHistory: "Read message history",
  MentionEveryone: "Mention @everyone, @here and all roles",
  UseExternalEmojis: "Use external emoji",
  ViewGuildInsights: "View server insights",
  Connect: "Connect",
  Speak: "Speak",
  MuteMembers: "Mute members",
  DeafenMembers: "Deafen members",
  MoveMembers: "Move members",
  UseVAD: "Use voice activity",
  ChangeNickname: "Change nickname",
  ManageNicknames: "Manage nicknames",
  ManageRoles: "Manage roles",
  ManageWebhooks: "Manage webhooks",
  ManageEmojisAndStickers: "Manage emoji and stickers",
  ManageGuildExpressions: "Manage expressions",
  UseApplicationCommands: "Use application commands",
  RequestToSpeak: "Request to speak",
  ManageEvents: "Manage events",
  ManageThreads: "Manage threads",
  CreatePublicThreads: "Create public threads",
  CreatePrivateThreads: "Create private threads",
  UseExternalStickers: "Use external stickers",
  SendMessagesInThreads: "Send messages in threads",
  UseEmbeddedActivities: "Use activities",
  ModerateMembers: "Time out members",
  ViewCreatorMonetizationAnalytics: "View monetization analytics",
  UseSoundboard: "Use soundboard",
  CreateGuildExpressions: "Create expressions",
  CreateEvents: "Create events",
  UseExternalSounds: "Use external sounds",
  SendVoiceMessages: "Send voice messages",
  SetVoiceChannelStatus: "Set voice channel status",
  SendPolls: "Create polls",
  UseExternalApps: "Use external apps",
  PinMessages: "Pin messages",
  BypassSlowmode: "Bypass slowmode",
};
function PermissionName({ name, t, dangerous }: { name: string; t: T; dangerous: boolean }) {
  return (
    <span title={name}>
      {lookup(t, names, name)}
      {dangerous && (
        <span className="text-danger ml-1 inline-flex items-center gap-1 text-xs">
          <TriangleAlert size={13} />
          {t("High impact")}
        </span>
      )}
    </span>
  );
}
const STATES = { deny: "Deny", inherit: "Inherit", allow: "Allow" } as const;
function Override({ name, initial, t, dangerous }: { dangerous: boolean; name: string; initial: string; t: T }) {
  const [value, set] = useState(initial);
  return (
    <div className="access-state">
      <PermissionName name={name} t={t} dangerous={dangerous} />
      <input type="hidden" name={name} value={value} />
      <div className="tri" role="group" aria-label={name}>
        {(["deny", "inherit", "allow"] as const).map((key, i) => {
          const Icon = [X, Minus, Check][i]!;
          const label = t(STATES[key]);
          return (
            <button
              key={key}
              type="button"
              aria-label={label}
              title={label}
              aria-pressed={key === value}
              onClick={() => set(key)}
            >
              <Icon size={17} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
function ViewAs({
  data,
  id,
  t,
  role,
  member,
  close,
}: Pick<Props, "data" | "id" | "t"> & { role: string; member: string; close: () => void }) {
  const [view, set] = useState<Awaited<ReturnType<ReturnType<typeof guildApi>["viewAs"]>> | null>();
  useEffect(() => {
    let live = true;
    guildApi(id)
      .viewAs(member ? { member } : { role })
      .then(
        (r) => {
          if (live) set(r);
        },
        () => {
          if (live) set(null);
        },
      );
    return () => {
      live = false;
    };
  }, [id, member, role]);
  const allowed = new Map(view?.channels.map((c) => [c.id, c]));
  const title = member ? view?.who : (data.roles.find((r) => r.id === role)?.name ?? "@everyone");
  return (
    <Dialog title={t("Visible channels")} close={close}>
      {!view ? (
        <p className="p-4">{view === null ? t("Check the member or role and your permissions") : "…"}</p>
      ) : (
        <>
          <p className="px-4 pb-3 text-sm">
            {title} · {t("{count} channels", { count: allowed.size })}
          </p>
          <div className="discord-view">
            {channelGroups(data).map((g) => {
              const channels = g.channels.filter((c) => allowed.has(c.id!));
              return channels.length ? (
                <div key={g.id}>
                  {g.name && <h3>{g.name}</h3>}
                  {channels.map((c) => (
                    <div className="flex gap-2 items-center py-1.5" key={c.id}>
                      <ChannelIcon type={c.type} />
                      <span className="truncate">{c.name}</span>
                      {allowed.get(c.id!)?.readOnly && <Eye size={15} />}
                    </div>
                  ))}
                </div>
              ) : null;
            })}
          </div>
          <p className="p-4 text-xs text-muted">
            {t("Current settings. An eye indicates restricted posting or connection.")}
          </p>
        </>
      )}
    </Dialog>
  );
}
