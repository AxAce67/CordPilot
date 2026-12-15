# Security

Detect spam and raids and respond automatically. Use Security in the dashboard or `get_security` / `plan_security` from the AI.

## Detections {#rules}

| Rule | Detects | Responses |
|---|---|---|
| Honeypot | Posts in a dedicated no-post channel | Monitor, delete, timeout, kick, ban |
| Spam | Bursts or repeated identical posts | Monitor, delete, timeout |
| Mentions | Many mentions in one post | Monitor, delete, timeout |
| Invites | Invites to other servers | Monitor, delete, timeout |
| Dangerous links | Links to domains on your blocklist | Monitor, delete, timeout |
| Raids | Many joins in a short time | Monitor, timeout |
| New accounts | Joins from very new accounts | Monitor, timeout |
| Bots | A bot being added | Monitor, kick |
| Mass changes | One person making many changes (such as deletions) quickly | Monitor |

Each rule has adjustable thresholds (posts per seconds, account age in hours and so on).

## Start by monitoring {#monitor}

Set rules to Monitor first and review the detections before automating. Once a response is automatic, it runs on every detection without approval.

## Alerts and exclusions {#alerts}

- Send detections to a private staff channel
- Exclude specific roles, members or channels
- Choose whether to DM affected members and whether to delete flagged posts

## Lockdown {#lockdown}

During a raid, stop `@everyone` from posting in selected channels. Admins and explicitly allowed members can still post. Unlock from the same screen to restore the original permissions.
