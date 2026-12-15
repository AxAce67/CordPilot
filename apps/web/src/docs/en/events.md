# Events

Create Discord events and let the bot announce them and send reminders. Use Events in the dashboard or `list_events` / `plan_server_actions` from the AI.

## Creating events {#create}

- Hold them in a voice channel, a stage, or somewhere else (a URL or place). Events somewhere else also need an end time
- Repeat daily, weekly, every two weeks or monthly. Monthly means the same weekday of the same week, such as the second Friday
- Start, end or delete them
- See who pressed Interested (`list_event_users` from the AI)

## Announcements and reminders {#notices}

The bot posts in a channel you choose when an event is created and before it starts (up to three reminders, such as one day, one hour or 10 minutes before). It can mention a role. From the AI, set `events` in `plan_automation`.

- Events in channels that `@everyone` cannot see are skipped
- Notices that are long overdue because the bot was offline are not sent
