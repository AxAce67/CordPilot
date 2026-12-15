import type { EmbedField, SidebarCategory } from "../../components/discord";

export type Change = { sign: "+" | "~" | "-"; kind: string; name: string; note?: string };

export type ToolCall = { tool: string; args: string; out: string; ms: number; approved?: boolean };

export type Preview =
  | { kind: "channels"; categories: SidebarCategory[] }
  | { kind: "message"; time: string; color: string; title: string; body: string }
  | { kind: "list"; title: string; rows: { label: string; value: string; ok: boolean }[] };

export interface HomeContent {
  hero: { title: string; lead: string; invite: string; dashboard: string };
  demo: { added: SidebarCategory; dm: { approve: string; decline: string } };
  clients: string;
  chat: {
    approved: string;
    items: { tab: string; ask: string; calls: ToolCall[]; answer: string; preview: Preview }[];
  };
  flow: {
    label: string;
    title: string;
    steps: { title: string; body: string }[];
    ask: string;
    plan: { title: string; rows: Change[] };
    result: { title: string; body: string; button: string };
  };
  dashboard: {
    label: string;
    title: string;
    lead: string;
    points: { title: string; body: string }[];
    mock: { server: string; mode: string; search: string; stats: [string, string][]; set: string };
  };
  tickets: {
    label: string;
    title: string;
    lead: string;
    points: { title: string; body: string }[];
    panel: { time: string; title: string; description: string; buttons: string[] };
    opened: {
      time: string;
      mention: string;
      title: string;
      description: string;
      fields: { name: string; value: string; inline?: boolean }[];
      footer: string;
      buttons: [string, string, string];
    };
  };
  capabilities: {
    label: string;
    title: string;
    groups: { title: string; items: string[] }[];
    scenes: {
      welcome: { text: string; roles: string[] };
      alert: { title: string; body: string };
      post: { time: string; title: string; body: string };
    };
  };
  setup: {
    label: string;
    title: string;
    lead: string;
    steps: [string, string, string][];
    checks: string[];
    modes: [string, string][];
    prompts: [string, string[]][];
    more: string;
    guide: string;
  };
  safety: {
    label: string;
    title: string;
    items: { title: string; body: string }[];
    dm: { time: string; title: string; description: string; fields: EmbedField[] };
  };
  compare: { title: string; lead: string; columns: [string, string]; rows: [string, string, string][] };
  faq: { label: string; title: string; items: { q: string; a: string }[] };
  final: { title: string; body: string };
}
