import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { useAccount, useGuildReads, useRead } from "./reads";
import { Pending } from "./Pending";
import { guildApi } from "../../api";
import { useI18n } from "../../i18n";
import { TicketEditor } from "../TicketEditor";
import { Pager, useLabels } from "./Operations";

export function Tickets({ id, version, onPlan }: { id: string; version: number; onPlan: (op: string) => void }) {
  const { ja, date } = useLabels();
  const { t } = useI18n();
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
  const labels: Record<string, string> = ja
    ? { open: "対応中", closed: "終了", deleted: "削除済み", all: "すべて" }
    : { open: "Open", closed: "Closed", deleted: "Deleted", all: "All" };
  return (
    <div className="sections">
      {stats && (
        <dl className="metrics">
          {(ja
            ? ["受付 · 30日", "終了 · 30日", "初回返信（分）", "平均評価"]
            : ["Opened · 30d", "Closed · 30d", "First reply (min)", "Rating"]
          ).map((title, i) => (
            <div key={title}>
              <dt>{title}</dt>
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
      {(failed || statsError) && <p role="alert">{t("common.error")}</p>}
      <section>
        <div className="section-title">
          <h2>{ja ? "問い合わせ" : "Requests"}</h2>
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
                {labels[key]}
              </button>
            ))}
          </div>
        </div>
        {listError ? (
          <p role="alert">{t("common.error")}</p>
        ) : !list ? (
          <Pending />
        ) : (
          <>
            <div className="records">
              {!list.rows.length && (
                <p className="empty">{ja ? "該当するチケットはありません" : "No matching tickets"}</p>
              )}
              {!!list.rows.length && (
                <div className="record record-head">
                  <span>{ja ? "番号・種類" : "Ticket"}</span>
                  <span>{ja ? "担当" : "Assignment"}</span>
                  <span>{ja ? "状態" : "Status"}</span>
                  <span>{ja ? "作成日時" : "Created"}</span>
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
                          {ticket.claimedBy ? (ja ? "自分（外れる）" : "You (release)") : ja ? "担当する" : "Claim"}
                        </button>
                      ) : (
                        <span className="break-all text-muted">{ticket.claimedBy}</span>
                      )}
                    </span>
                    <span>
                      <span className="status" data-tone={ticket.status === "open" ? "warn" : undefined}>
                        {labels[ticket.status]}
                      </span>
                    </span>
                    <span className="text-muted">{stamp}</span>
                    {target && (
                      <a
                        className="p-1"
                        href={`https://discord.com/channels/${id}/${ticket.channelId}`}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={(ja ? "Discordで開く " : "Open in Discord ") + "#" + ticket.number}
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
        <h2>{ja ? "受付の設定" : "Intake settings"}</h2>
        <TicketEditor id={id} onPlan={onPlan} />
      </section>
    </div>
  );
}
