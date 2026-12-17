import type { Lang } from "../../../packages/core/src/i18n/languages";
import type { Publication } from "../../../packages/core/src/messages/schema";
import type { StatusReport } from "../../api/src/status";
import type { TicketsConfigInput } from "../../../packages/core/src/modules/tickets";

export type ManagementData = Awaited<
  ReturnType<typeof import("../../../packages/core/src/modules/community").management>
>;
export type TicketSettings = TicketsConfigInput & Required<Pick<TicketsConfigInput, "panels">>;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

let freshUntil = 0;

export function preferFresh() {
  freshUntil = Date.now() + 3000;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (Date.now() < freshUntil) headers.set("cache-control", "no-cache");
  const res = await fetch(path, { credentials: "include", ...init, headers });
  const body = res.headers.get("content-type")?.includes("json") ? await res.json() : null;
  if (!res.ok) throw new ApiError(res.status, (body as { message?: string } | null)?.message ?? res.statusText);
  return body as T;
}

const post = (body?: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body ?? {}),
});

export interface Me {
  name: string;
  image: string | null;
  discordId: string;
  lang: Lang | null;
}

export interface Guild {
  icon?: string;
  id: string;
  name: string;
}

export interface PublicConfig {
  discordClientId: string;
  mcpUrl: string;
  status: boolean;
}

export interface ConnectedApp {
  id: string;
  name: string;
  uri: string | null;
  icon: string | null;
  granted: string;
  lastUsed: string | null;
}

export interface OAuthClientInfo {
  name: string;
  uri: string | null;
  icon: string | null;
}

export const api = {
  config: () => request<PublicConfig>("/api/public/config"),
  status: () => request<StatusReport>("/api/public/status"),
  oauthClient: (clientId: string) =>
    request<OAuthClientInfo>(`/api/public/oauth-client?client_id=${encodeURIComponent(clientId)}`),
  me: () => request<Me>("/api/v1/me"),
  saveLang: (lang: Lang) => request("/api/v1/me/language", { ...post({ lang }), method: "PUT" }),
  guilds: () => request<Guild[]>("/api/v1/guilds"),
  apps: () => request<ConnectedApp[]>("/api/v1/apps"),
  revokeApp: (id: string) => request("/api/v1/apps/" + encodeURIComponent(id) + "/revoke", post()),
  auth: {
    discord: (callbackURL: string) =>
      request<{ url: string }>("/api/auth/sign-in/social", post({ provider: "discord", callbackURL })),
    consent: (accept: boolean, oauthQuery: string) =>
      request<{ url?: string; redirect_uri?: string; redirectURI?: string }>(
        "/api/auth/oauth2/consent",
        post({ accept, oauth_query: oauthQuery }),
      ),
    signOut: () => request("/api/auth/sign-out", post()),
  },
};

export const inviteUrl = (clientId: string) =>
  `https://discord.com/oauth2/authorize?${new URLSearchParams({ client_id: clientId, scope: "bot applications.commands", permissions: "8" })}`;

export type Mode = "readonly" | "always" | "auto" | "off";
export interface Operation {
  id: string;
  source: "mcp" | "dashboard" | "slash";
  kind: string;
  status: string;
  createdAt: string;
  approvalExpiresAt?: string | null;
}
export interface Detail extends Operation {
  publication?: Publication;
  preview: string;
  previewPages: number;
  outputs: string[];
  error?: string;
  progress: { done: number; total: number };
  revertOf: string | null;
}
interface Ticket {
  number: number;
  type: string;
  status: "open" | "closed" | "deleted";
  channelId: string;
  createdAt: string;
  claimedBy: string | null;
}
interface TicketPage {
  rows: Ticket[];
  more: boolean;
}
export interface Overview {
  insights?: Awaited<ReturnType<typeof import("../../../packages/core/src/modules/admissions").insights>> | null;
  server: { name: string; channels: number; roles: number; openTickets: number };
  features: Record<string, boolean | number>;
  mode: Mode;
  history: Operation[];
  pending: Operation[];
  more: boolean;
}
interface Outcome {
  status: string;
  reason?: string;
  operationId?: string;
}
interface PlanPreview {
  operationId: string | null;
  preview: string;
  notes: string[];
}

export function guildApi(id: string) {
  const base = `/api/v1/guilds/${encodeURIComponent(id)}`;
  const path = (op: string) => `${base}/operations/${encodeURIComponent(op)}`;
  return {
    automation: () =>
      request<Awaited<ReturnType<typeof import("../../../packages/core/src/automation/config").automationPage>>>(
        base + "/automation",
      ),
    serverStats: (days: number) => request<ServerStats>(base + "/stats?days=" + days),
    giveaways: () => request<GiveawayList>(base + "/giveaways"),
    levels: () => request<LevelData>(base + "/levels"),
    events: () => request<EventList>(base + "/events"),
    eventUsers: (event: string) =>
      request<Awaited<ReturnType<typeof import("../../../packages/core/src/queries").listEventUsers>>>(
        base + "/events/" + encodeURIComponent(event) + "/users",
      ),
    backups: (create = false) =>
      request<{ id: string; created: string; slot: string }[]>(base + "/backups", create ? post() : {}),
    backup: (key: string) =>
      request<Pick<ManagementData, "roles" | "channels" | "categories">>(base + "/backups/" + encodeURIComponent(key)),
    reviews: () => request<{ id: string; user: string; joined: string }[]>(base + "/reviews"),
    decide: (id: string, approve: boolean) => request(base + "/reviews", post({ id, approve })),
    site: () => request<{ key: string }>(base + "/verify"),
    verify: (id: string, token: string) => request(base + "/verify", post({ id, token })),
    publish: (value: Publication) => request<{ operationId: string }>(base + "/messages", post(value)),
    messages: () => request<DeliveryHistory>(base + "/messages"),
    members: (q: string) =>
      request<{ id: string; username: string }[]>(base + "/messages/members?q=" + encodeURIComponent(q)),
    stop: (job: string) => request(base + "/messages/" + encodeURIComponent(job) + "/stop", post()),
    messageAction: (channel: string, messageId: string, action: string) =>
      request<{ operationId: string }>(base + "/messages/action", post({ channel, messageId, action })),
    activity: (category = "") =>
      request<Activity>(base + "/activity" + (category ? "?category=" + encodeURIComponent(category) : "")),
    directory: (q: string, after?: string) =>
      request<Directory>(
        base + "/members?" + new URLSearchParams({ ...(q ? { q } : {}), ...(after ? { after } : {}) }),
      ),
    profile: (user: string) => request<Profile>(base + "/members/" + encodeURIComponent(user)),
    moderation: () => request<{ id: string; createdAt: string; kind: string; target: string }[]>(base + "/moderation"),
    security: (days: number) => request<SecurityData>(base + "/security?days=" + days),
    management: () => request<ManagementData>(base + "/manage"),
    viewAs: (query: { role: string } | { member: string }) =>
      request<{ who: string; channels: { id: string; readOnly: boolean }[] }>(base + "/view-as", post(query)),
    inspect: (q: { left: string; channel?: string; member?: string; role?: string }) =>
      request<[string[], string[]]>(base + "/inspect", post(q)),
    plan: (kind: string, value: unknown) => request<{ operationId: string }>(base + "/plan", post({ kind, value })),
    stats: () =>
      request<import("../../../packages/core/src/modules/ticket-stats").TicketStats>(base + "/tickets/stats"),
    ticketList: (status: string, page: number) =>
      request<TicketPage>(base + "/tickets/list?status=" + encodeURIComponent(status) + "&page=" + page),
    tickets: () => request<TicketSettings | null>(base + "/tickets"),
    planTickets: (settings: TicketSettings) =>
      request<{ operationId: string; preview: string }>(base + "/tickets", post(settings)),
    list: (page: number, summary = false) =>
      request<Overview>(`${base}/operations?page=${page}&summary=${Number(summary)}`),
    detail: (op: string, page: number) => request<Detail>(`${path(op)}/detail?page=${page}`),
    decision: (op: string, approve: boolean) => request<Outcome>(path(op) + "/decision", post({ approve })),
    revert: (op: string) => request<PlanPreview>(path(op) + "/revert", post({})),
    apply: (op: string) => request<Outcome>(path(op) + "/apply", post({})),
    discard: (op: string) => request<Outcome>(path(op) + "/discard", post({})),
    mode: (mode: Mode) => request<Outcome>(base + "/mode", post({ mode })),
  };
}

type Delivery = { id: string; channel: string; at: string; title: string; repeat: string | null; custom: boolean };
export type DeliveryHistory = { jobs: (Delivery & { state: string })[]; sent: (Delivery & { messageId: string })[] };

export type SecurityData = {
  intents: { members: boolean; messageContent: boolean } | null;
  config: import("../../../packages/core/src/security/schema").Policy;
  locked: string[];
  missing: string[];
  admins: string[];
  events: { id: string; rule: string; userId: string; channelId: string | null; outcome: string; createdAt: string }[];
};

type Wire<T> = T extends Date ? string : T extends object ? { [K in keyof T]: Wire<T[K]> } : T;
export type ServerStats = import("../../../packages/core/src/stats").ServerStats;
export type GiveawayList = {
  giveaways: Awaited<ReturnType<typeof import("../../../packages/core/src/modules/giveaways").listGiveaways>>;
  polls: Awaited<ReturnType<typeof import("../../../packages/core/src/modules/polls").listPolls>>;
};
export type LevelData = Awaited<ReturnType<typeof import("../../../packages/core/src/levels").levelsPage>>;
export type EventList = Awaited<ReturnType<typeof import("../../../packages/core/src/queries").listEvents>>;
export type Directory = Wire<
  Awaited<ReturnType<typeof import("../../../packages/core/src/staff/cases").memberDirectory>>
>;
export type Profile = Wire<Awaited<ReturnType<typeof import("../../../packages/core/src/staff/cases").memberProfile>>>;
export type Activity = Wire<
  Awaited<ReturnType<typeof import("../../../packages/core/src/staff/activity").activityPage>>
>;
