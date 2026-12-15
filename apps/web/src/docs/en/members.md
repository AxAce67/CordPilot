# Members

Search members, manage roles, take action and keep warnings and notes.

## Finding members {#find}

- `find_members`: by name or ID
- `list_members`: filter by role, no role, join date or bots
- `get_member`: one member's record (roles, timeout, warning points, warnings and notes, detections, tickets, actions taken)

Listing members requires the bot's Server Members Intent.

## Actions {#actions}

`plan_member_actions` drafts:

- Adding and removing roles, nicknames
- Timeouts, kicks, bans and unbans
- Voice mute, move and disconnect
- Pruning inactive members

With `select`, everyone matching a filter is included. The targets are **fixed when the plan is created** and only they are affected. The owner, the bot itself and anyone you cannot manage by role hierarchy are excluded automatically.

## Warnings and notes {#warnings}

- **Warnings** carry points and an optional expiry, and can be sent to the member by DM
- **Notes** are staff-only and never shown to the member
- When active points reach a threshold, CordPilot acts automatically (DM, timeout or review). Set thresholds under Moderation in the dashboard
- Revoking a warning does not lift restrictions already applied

The AI uses `get_staff` / `plan_staff`.

## Verification review {#review}

When verification uses manual review, `list_member_reviews` lists pending members and `plan_member_review` drafts approvals or rejections. Decisions count as high-impact changes.
