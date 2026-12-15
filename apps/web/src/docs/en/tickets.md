# Tickets

A support desk for your server. When a member presses a panel button, CordPilot opens a channel or thread that only they and your staff can see.

## Settings {#config}

| Setting | Meaning |
|---|---|
| Types | "Support", "Bug report" and so on. Up to 5 as buttons, 25 as a select menu |
| Mode | A private channel (in a category) or a private thread (under a parent channel) |
| Staff roles | Roles that handle the type. At least one |
| Form | Up to 5 questions asked before opening, short or paragraph |
| Naming | A number such as `ticket-0042`, or the user's name |
| Auto close | Close after this many idle hours (0 = off) |
| Delete | Delete this many hours after closing |
| Transcript | DM it to the opener on close, or keep it in a log channel |
| Rating | Ask the opener for a 1–5 rating by DM after closing |

Panels can show a banner image, open tickets and the average first reply time. The AI uses `get_tickets_config` / `plan_tickets_setup`.

## Commands inside a ticket {#commands}

| Command | What it does |
|---|---|
| `/ticket claim` / `unclaim` | Take or release the ticket |
| `/ticket close` | Close with a reason |
| `/ticket closerequest` | Ask the opener whether it is resolved |
| `/ticket reopen` | Reopen |
| `/ticket add` / `remove` | Add or remove a member |
| `/ticket rename` | Rename |
| `/ticket transcript` | Get the transcript |
| `/ticket delete` | Delete |

## Lists and stats {#stats}

Tickets in the dashboard, or `list_tickets` / `get_ticket_stats`, show status, assignees, first reply times and ratings. `plan_ticket_assignment` takes or releases a ticket for you.

> Transcripts are sent to Discord log channels and DMs. Let your members know how ticket records are handled.
