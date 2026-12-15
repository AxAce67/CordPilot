# Logs and moderation

Record what happens and decide responses with warning points.

## Logs {#logs}

Under Activity logs in the dashboard, choose a destination channel and retention (1–365 days) for each category. Nothing is recorded by default.

| Category | Records |
|---|---|
| Message | Edits and deletions |
| Member | Joins, leaves and nickname changes |
| Voice | Joins, leaves and moves |
| Role | Roles created or deleted, roles given or removed |
| Channel | Channels created or deleted, permission changes |
| Moderation | Timeouts, kicks and bans |
| Security | Detections and responses |
| Server | Server setting changes |

- Saving message contents is optional. Content the bot never saw cannot be shown
- Exclude specific members, channels or roles
- Retention does not delete logs already posted to Discord channels

The AI uses `get_staff` / `plan_staff` for destinations and exclusions.

## Warning points {#points}

Under Moderation in the dashboard, set what happens at each point threshold:

- Notify by DM
- Time out (for a set duration)
- Send to review

See [Members](/docs/members#warnings) for recording warnings.

## Discord AutoMod {#automod}

Discord's AutoMod rules (keywords, spam, presets, mention spam, profiles) can be managed from the dashboard or in the ServerSpec. Use a private staff channel for alerts.

## History {#history}

Every change made through CordPilot is kept in the history, and Discord's audit log records `CordPilot operation <ID>`, so you can always trace who did what.
