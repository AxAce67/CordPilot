# Server structure

Describe channels, categories, roles and permissions as **the state you want (a ServerSpec)**, and CordPilot changes only the difference.

## Flow {#flow}

1. The AI reads the current structure with `get_server_structure`
2. It writes a spec for the parts you want to change
3. `plan_server_changes` creates a diff preview (Discord does not change)
4. Once approved, `apply_changes` applies it

## What you can manage {#scope}

- **Server settings**: name, description, verification level, default notifications, AFK, system messages, Community, rules and updates channels, locale, boost progress bar, paused invites
- **Roles**: name, color, hoist, mentionable, icon, permissions, order
- **Categories and channels**: text, voice, announcement, forum and stage. Name, order, topic, slowmode, NSFW, voice settings, forum tags and more
- **Permission overwrites**: roles, `@everyone` and individual members, plus category sync
- **Emojis, stickers, soundboard**, **widget**, **AutoMod**, **welcome screen and onboarding**

See [ServerSpec](/docs/server-spec) for the format.

## Untouched unless listed {#declarative}

Only what you list is managed. Roles and channels you leave out stay as they are. Only items named under `delete` are deleted.

## Large servers {#large}

- Large servers return an overview first, then just the categories or sections you need
- Plans with more than 30 changes are summarized; read the full plan page by page with `get_operation`
- Changes apply one by one in the background, so slow rate limits never time out the AI

## Copying channels {#copy}

`plan_channel_copy` duplicates a channel with its settings and permissions.

## Inspecting permissions {#inspect}

`inspect_permissions` computes effective permissions: what a member can do in a channel, who can see a channel, and who holds a permission. The dashboard's Permissions page compares roles with each other or with members.

## Not supported {#unsupported}

- Vanity URLs (bots cannot change them through the Discord API)
- Slash command permissions of other bots
