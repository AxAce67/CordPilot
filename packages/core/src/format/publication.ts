import { t } from "../i18n";
import type { Control, Publication, RichEmbed } from "../messages/schema";
import type { Step } from "../plan";
import type { Namer } from "./context";

type Summary = Omit<Publication, "files"> & { files?: { name: string }[] };

const embedLines = (e: RichEmbed) => [
  t("[embed] {title} {text}", { title: e.title ?? "", text: e.description ?? "" }),
  ...[e.author?.name, ...(e.fields ?? []).map((f) => `${f.name}: ${f.value}`), e.footer?.text].filter(Boolean),
  ...[e.url, e.author?.url, e.image?.url, e.thumbnail?.url].filter(Boolean),
];

export function publicationLines({ channelNames, roleNames }: Namer, s: Step & { op: "publish" }) {
  const v = JSON.parse(s.summary) as Summary;
  const channel = channelNames.get(s.channelId) ?? s.channelId;
  const role = (id: string) => "@" + (roleNames.get(id) ?? id);
  const target = (c: Control) => {
    if (c.type === "link") return c.url;
    if (c.type === "menu") return c.roles.map(role).join(", ");
    return c.type === "ticket" ? t("Tickets") : role(c.role);
  };
  const lines = [
    v.content,
    ...(v.sections ?? []),
    ...(v.embeds ?? []).flatMap(embedLines),
    ...(v.controls ?? []).map((c) => t("Button: {label} → {target}", { label: c.label, target: target(c) })),
    v.files?.length && t("Files: {names}", { names: v.files.map((f) => f.name).join(", ") }),
    v.sender && t("Posted as {name}", { name: v.sender.username }),
    v.at && t("Scheduled for {time}", { time: v.at }),
    v.repeat && t("Repeats: {repeat}", { repeat: t(v.repeat) }),
  ];
  return [
    (v.edit ? `~ ${t("Edit the post in #{channel}", { channel })}` : `+ ${t("Post #{channel}", { channel })}`) +
      (v.mentions ? t(" (sends mentions)") : ""),
    ...lines.flatMap((line) => (line ? [`      ${line}`] : [])),
  ];
}
