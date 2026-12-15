# Approval modes

How much you check before AI changes are applied. The setting is **per user and per server** and only applies to requests from AI clients. Changes you make yourself in the dashboard never need approval.

## The four modes {#modes}

| Mode | Inspect and plan | Normal changes | High-impact changes |
|---|---|---|---|
| **Read only** | Yes | No | No |
| **Ask every time** (recommended) | Yes | DM approval | DM approval |
| **Auto** | Yes | Applied | DM approval |
| **Full access** | Yes | Applied | Applied |

The hosted bot defaults to Ask every time. The local edition (your own bot token) defaults to Full access.

## High-impact changes {#high-impact}

In Auto, these hard-to-undo or wide-reaching changes still need approval:

- Deleting channels, roles, emojis, messages and so on
- Bans, kicks, timeouts, pruning, verification decisions, warnings and notes
- Role permission and channel overwrite changes, granting roles with powerful permissions
- Reordering roles, server-wide settings, AutoMod and onboarding
- Announcements, lockdown and honeypots
- Verification, security, logging and automation settings
- Approval mode changes

## Changing the mode {#change}

- **Dashboard**: pick a server, then Server settings → AI permissions
- **From the AI**: ask "Set my approval mode to Ask every time" (`set_approval_mode`)

Making it **stricter** applies right away. Making it **looser** always requires DM approval itself, so the AI cannot switch to Full access first to skip approvals.

## Approving by DM {#dm}

- The DM shows the changes with Approve and apply and Decline buttons
- Only the person who asked can press them
- They expire after 10 minutes. Ask the AI again to draft a new plan
- Pending changes are also listed under Approvals in the dashboard

> ! Full access applies bans and deletions without asking. Use it only with clients you trust and for work you know well.
