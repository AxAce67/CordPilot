import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { useAccount, useGuildReads, useRead } from "./reads";
import { Pending } from "./Pending";
import { guildApi } from "../../api";
import { lookup, type Key } from "../../i18n";
import { TicketEditor } from "../TicketEditor";
import { Pager, useLabels } from "./Operations";

const LABELS: Record<string, Key> = { open: "In progress", closed: "Closed", deleted: "Deleted", all: "All" };

export function Tickets({ id, version, onPlan }: { id: string; version: number; onPlan: (op: string) => void }) {
  const { t, date } = useLabels();
  const { data: me } = useAccount();
  const reads = useGuildReads();
  const [saving, wait] = useState(false);
  const [failed, fail] = useState(false);
  const { data: stats, error: statsError } = useRead(reads.stats, undefined, version);
  const assign = async (number: number, claim: boolean) => {
    wait(true);
    fail(false);
    try {
      onPlan((await guildApi(id).plan("assignment", { number, claim })).operationId);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  };
  const [status, filter] = useState("open");
  const [page, change] = useState(1);
  const { data: list, error: listError } = useRead(reads.tickets, status + "/" + page, version);
  return (
    <div className="sections">
      {stats && (
        <dl className="metrics">
          {(["Opened · 30 days", "Closed · 30 days", "First reply (min)", "Rating"] as const).map((title, i) => (
            <div key={title}>
              <dt>{t(title)}</dt>
              <dd>
                {
                  [
                    stats.created,
                    stats.closed,
                    stats.avgFirstResponseMs == null ? "–" : Math.round(stats.avgFirstResponseMs / 60000),
                    stats.avgRating?.toFixed(1) ?? "–",
                  ][i]
                }
              </dd>
            </div>
          ))}
        </dl>
      )}
      {(failed || statsError) && <p role="alert">{t("Could not load this. Please try again later.")}</p>}
      <section>
        <div className="section-title">
          <h2>{t("Requests")}</h2>
          <div className="switcher">
            {["open", "closed", "all"].map((key) => (
              <button
                key={key}
                aria-pressed={key === status}
                onClick={() => {
                  filter(key);
                  change(1);
                }}
              >
                {t(LABELS[key]!)}
              </button>
            ))}
          </div>
        </div>
        {listError ? (
          <p role="alert">{t("Could not load this. Please try again later.")}</p>
        ) : !list ? (
          <Pending />
        ) : (
          <>
            <div className="records">
              {!list.rows.length && <p className="empty">{t("No matching tickets")}</p>}
              {!!list.rows.length && (
                <div className="record record-head">
                  <span>{t("Ticket")}</span>
                  <span>{t("Assignment")}</span>
                  <span>{t("Status")}</span>
                  <span>{t("Created")}</span>
                </div>
              )}
              {list.rows.map((ticket) => {
                const target = ticket.status !== "deleted" && /^\d+$/.test(ticket.channelId);
                const stamp = date(ticket.createdAt);
                return (
                  <div className="record" key={ticket.number}>
                    <span className="font-medium">
                      #{String(ticket.number).padStart(4, "0")} · {ticket.type}
                      <small className="block font-normal text-muted sm:hidden">{stamp}</small>
                    </span>
                    <span>
                      {ticket.status !== "open" ? (
                        <span className="text-muted">—</span>
                      ) : !ticket.claimedBy || ticket.claimedBy === me?.discordId ? (
                        <button
                          disabled={saving}
                          className="link py-1"
                          onClick={() => assign(ticket.number, !ticket.claimedBy)}
                        >
                          {ticket.claimedBy ? t("You (release)") : t("Claim")}
                        </button>
                      ) : (
                        <span className="break-all text-muted">{ticket.claimedBy}</span>
                      )}
                    </span>
                    <span>
                      <span className="status" data-tone={ticket.status === "open" ? "warn" : undefined}>
                        {lookup(t, LABELS, ticket.status)}
                      </span>
                    </span>
                    <span className="text-muted">{stamp}</span>
                    {target && (
                      <a
                        className="p-1"
                        href={`https://discord.com/channels/${id}/${ticket.channelId}`}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={t("Open #{number} in Discord", { number: ticket.number })}
                      >
                        <ArrowUpRight size={16} />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
            <Pager page={page} change={change} more={list.more} />
          </>
        )}
      </section>
      <section className="ticket-settings">
        <h2>{t("Intake settings")}</h2>
        <TicketEditor id={id} onPlan={onPlan} />
      </section>
    </div>
  );
}
