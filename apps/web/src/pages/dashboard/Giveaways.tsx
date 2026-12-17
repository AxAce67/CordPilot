import { Plus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { GiveawayList } from "../../api";
import { Button } from "../../components/ui";
import { type T } from "../../i18n";
import { Channel, Group, Review, type Props } from "./Fields";
import { Pending } from "./Pending";
import { useGuildReads, useRead } from "./reads";

type Giveaway = GiveawayList["giveaways"][number];
type Poll = GiveawayList["polls"][number];
type Plan = Props["plan"];
const MAX_ANSWERS = 10;

const when = (t: T, time: string) => new Date(time).toLocaleString(t.lang, { dateStyle: "medium", timeStyle: "short" });

function useChannelName({ data }: Pick<Props, "data">) {
  const channels = [...data.channels, ...data.categories.flatMap((c) => c.channels ?? [])];
  return (id: string) => "#" + (channels.find((c) => c.id === id)?.name ?? id);
}

function GiveawayCard({ g, place, t, plan }: { g: Giveaway; place: string; t: T; plan: Plan }) {
  const open = g.status === "open";
  const act = (action: string, more = {}) => plan({ action, id: g.id, ...more }, "fun");
  return (
    <article className="panel flex flex-wrap items-start justify-between gap-4 p-5">
      <div className="min-w-0">
        <h3 className="font-semibold">{g.prize}</h3>
        <p className="mt-1 text-[13px] text-muted">
          {[
            open ? t("Ends {time}", { time: when(t, g.ends) }) : t("Ended"),
            place,
            t("Entries: {count}", { count: g.entries }),
            t("Number of winners: {count}", { count: g.winners }),
          ].join(" · ")}
        </p>
        {!open && !g.picked.length && <p className="mt-3 text-[13px]">{t("Nobody could win.")}</p>}
        {!!g.picked.length && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {g.picked.map((w) => (
              <li
                key={w.id}
                className="flex items-center gap-2 rounded-md border border-border py-1 pl-3 pr-1 text-[13px]"
              >
                {w.name}
                <Button type="button" variant="ghost" onClick={() => act("reroll_giveaway", { user: w.id })}>
                  {t("Redraw")}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex gap-2">
        {open && (
          <Button type="button" variant="secondary" onClick={() => act("end_giveaway")}>
            {t("Draw now")}
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={() => act("delete_giveaway")}>
          {t("Delete")}
        </Button>
      </div>
    </article>
  );
}

function PollCard({ poll, place, t, plan }: { poll: Poll; place: string; t: T; plan: Plan }) {
  const most = Math.max(1, ...poll.answers.map((a) => a.votes));
  return (
    <article className="panel p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-semibold">{poll.question}</h3>
          <p className="mt-1 text-[13px] text-muted">
            {poll.ended || !poll.ends ? t("Ended") : t("Ends {time}", { time: when(t, poll.ends) })} · {place}
          </p>
        </div>
        {!poll.ended && (
          <Button
            type="button"
            variant="secondary"
            onClick={() => plan({ action: "end_poll", channel: poll.channelId, messageId: poll.messageId }, "fun")}
          >
            {t("End now")}
          </Button>
        )}
      </div>
      <ol className="stats-rank mt-4">
        {poll.answers.map((a, n) => (
          <li key={n}>
            <span>{a.text}</span>
            <em>{t("{votes} votes", { votes: a.votes })}</em>
            <i style={{ width: `${(a.votes / most) * 100}%` }} />
          </li>
        ))}
      </ol>
    </article>
  );
}

function Lists(props: Props) {
  const { t, plan } = props;
  const { data, error } = useRead(useGuildReads().giveaways, undefined);
  const place = useChannelName(props);
  if (error) return <p role="alert">{t("Could not load this. Please try again later.")}</p>;
  if (!data) return <Pending />;
  return (
    <>
      <section>
        <div className="section-title">
          <h2>{t("Giveaways")}</h2>
        </div>
        {data.giveaways.length ? (
          <div className="stack">
            {data.giveaways.map((g) => (
              <GiveawayCard key={g.id} g={g} place={place(g.channelId)} t={t} plan={plan} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">{t("No giveaways yet.")}</p>
        )}
      </section>
      {!!data.polls.length && (
        <section>
          <div className="section-title">
            <h2>{t("Polls")}</h2>
          </div>
          <div className="stack">
            {data.polls.map((poll) => (
              <PollCard key={poll.messageId} poll={poll} place={place(poll.channelId)} t={t} plan={plan} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function fields(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  const form = new FormData(e.currentTarget);
  return (key: string) => String(form.get(key) ?? "").trim() || undefined;
}

function CreateGiveaway({ data, t, plan }: Props) {
  const [channel, setChannel] = useState("");
  const submit = (e: FormEvent<HTMLFormElement>) => {
    const text = fields(e);
    plan(
      {
        action: "create_giveaway",
        channel,
        prize: text("prize"),
        description: text("description"),
        winners: Number(text("winners")),
        ends: new Date(text("ends")!).toISOString(),
        role: text("role"),
        memberDays: Number(text("memberDays") ?? 0),
      },
      "fun",
    );
  };
  return (
    <form onSubmit={submit}>
      <Group
        title={t("Start a giveaway")}
        description={t("Members enter with a button. The bot draws the winners when it ends and announces them.")}
      >
        <div className="grid w-full gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            {t("Prize")}
            <input name="prize" required maxLength={200} />
          </label>
          <label>
            {t("Channel")}
            <Channel data={data} t={t} value={channel} change={setChannel} announcement />
          </label>
          <label>
            {t("Ends")}
            <input name="ends" type="datetime-local" required />
          </label>
          <label>
            {t("Number of winners")}
            <input name="winners" type="number" min={1} max={20} defaultValue={1} required />
          </label>
          <label>
            {t("Who can enter")}
            <select name="role" defaultValue="">
              <option value="">{t("Everyone")}</option>
              {data.roles
                .filter((r) => r.name !== "@everyone")
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            {t("Days since joining (0 for no limit)")}
            <input name="memberDays" type="number" min={0} max={365} defaultValue={0} required />
          </label>
          <label className="sm:col-span-2">
            {t("Description (optional)")}
            <textarea name="description" maxLength={1000} rows={3} />
          </label>
        </div>
        <Review t={t} />
      </Group>
    </form>
  );
}

function CreatePoll({ data, t, plan }: Props) {
  const [channel, setChannel] = useState("");
  const [answers, set] = useState(["", ""]);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    const text = fields(e);
    plan(
      {
        action: "create_poll",
        channel,
        question: text("question"),
        answers: answers.map((answer) => ({ text: answer })),
        hours: Number(text("hours")),
        multiple: !!text("multiple"),
      },
      "fun",
    );
  };
  return (
    <form onSubmit={submit}>
      <Group title={t("Create a poll")} description={t("Uses Discord's own polls, posted by the bot.")}>
        <div className="grid w-full gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            {t("Question")}
            <input name="question" required maxLength={300} />
          </label>
          <div className="grid gap-2 sm:col-span-2">
            {answers.map((answer, n) => (
              <div key={n} className="flex items-center gap-2">
                <input
                  aria-label={t("Answer {number}", { number: n + 1 })}
                  placeholder={t("Answer {number}", { number: n + 1 })}
                  required
                  maxLength={55}
                  value={answer}
                  onChange={(e) => set(answers.map((old, i) => (i === n ? e.target.value : old)))}
                />
                {answers.length > 2 && (
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={t("Remove")}
                    onClick={() => set(answers.filter((_, i) => i !== n))}
                  >
                    <X size={15} />
                  </Button>
                )}
              </div>
            ))}
            {answers.length < MAX_ANSWERS && (
              <div>
                <Button type="button" variant="secondary" onClick={() => set([...answers, ""])}>
                  <Plus size={15} />
                  {t("Add an answer")}
                </Button>
              </div>
            )}
          </div>
          <label>
            {t("Channel")}
            <Channel data={data} t={t} value={channel} change={setChannel} announcement />
          </label>
          <label>
            {t("Open for (hours)")}
            <input name="hours" type="number" min={1} max={768} defaultValue={24} required />
          </label>
          <label className="check sm:col-span-2">
            <input name="multiple" type="checkbox" />
            {t("Allow several answers")}
          </label>
        </div>
        <Review t={t} />
      </Group>
    </form>
  );
}

export function Giveaways(props: Props) {
  return (
    <div className="sections">
      <Lists {...props} />
      <CreateGiveaway {...props} />
      <CreatePoll {...props} />
    </div>
  );
}
