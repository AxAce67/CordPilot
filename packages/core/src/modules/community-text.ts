export function renderNotice(note: { title: string; description: string }, user: string, server: string, count = 100) {
  const replace = (s: string) =>
    s.replace(/\{(user|server|count)\}/g, (_, key) =>
      key === "user" ? user : key === "count" ? String(count) : server,
    );
  return {
    title: replace(note.title).slice(0, 256),
    description: replace(note.description).slice(0, 4096) || undefined,
  };
}

export const roleLimit = (style: "buttons" | "select") => (style === "buttons" ? 5 : 25);

export function requiresWeb(v: {
  mode: string;
  youngHours: number;
  youngMode: string;
  raidMinutes: number;
  raidMode: string;
}) {
  return (
    v.mode === "web" ||
    (v.mode === "button" &&
      ((v.youngHours > 0 && v.youngMode === "web") || (v.raidMinutes > 0 && v.raidMode === "web")))
  );
}
