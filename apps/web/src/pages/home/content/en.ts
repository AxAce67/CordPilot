import type { HomeContent } from "../content";

const en: HomeContent = {
  hero: {
    title: "The Discord bot\nyour AI can run.",
    lead: "Ask Claude Code or Codex for a change. CordPilot drafts it, and nothing touches your server until you have reviewed and approved it.",
    invite: "Add to Discord",
    dashboard: "Dashboard",
  },
  demo: {
    added: {
      name: "Support",
      added: true,
      channels: [
        { name: "contact", added: true },
        { name: "desk-log", added: true, locked: true },
      ],
    },
    dm: { approve: "Approve", decline: "Decline" },
  },
  clients: "Works from any AI that supports remote MCP",
  chat: {
    approved: "Approved in DM",
    items: [
      {
        tab: "Support desk",
        ask: "Set up a support desk. Only Staff should see the logs.",
        calls: [
          { tool: "get_server_structure", args: "", out: "4 categories · 18 channels · Staff role found", ms: 210 },
          {
            tool: "plan_server_changes",
            args: "support desk",
            out: "+ Support  + #contact  + #desk-log (Staff only)",
            ms: 64,
          },
          { tool: "apply_changes", args: "op_7f3a", out: "Applied 3 changes", ms: 1840, approved: true },
        ],
        answer: "Created #contact and #desk-log. Only Staff can see #desk-log.",
        preview: {
          kind: "channels",
          categories: [
            {
              name: "Support",
              added: true,
              channels: [
                { name: "contact", added: true },
                { name: "desk-log", added: true, locked: true },
              ],
            },
          ],
        },
      },
      {
        tab: "Permissions",
        ask: "Who can see #staff?",
        calls: [
          {
            tool: "inspect_permissions",
            args: "#staff",
            out: "Can view: Staff, Admin · Cannot: @everyone, Member",
            ms: 86,
          },
        ],
        answer: "Only the Staff and Admin roles can see #staff. Nothing was changed.",
        preview: {
          kind: "list",
          title: "Who can see #staff",
          rows: [
            { label: "Staff", value: "Allowed by role", ok: true },
            { label: "Admin", value: "Administrator", ok: true },
            { label: "Member", value: "Not allowed", ok: false },
            { label: "@everyone", value: "View denied", ok: false },
          ],
        },
      },
      {
        tab: "Spam",
        ask: "Turn on spam protection. Time out link spammers for 10 minutes.",
        calls: [
          { tool: "get_security", args: "", out: "Spam protection: off · Dangerous links: off", ms: 38 },
          {
            tool: "plan_security",
            args: "links → timeout 10m",
            out: "Spam protection on · link floods time out for 10m",
            ms: 22,
          },
          { tool: "apply_changes", args: "op_91c2", out: "Applied 2 changes", ms: 960, approved: true },
        ],
        answer: "Spam protection is on. Anyone who floods links is timed out for 10 minutes.",
        preview: {
          kind: "message",
          time: "#mod-log",
          color: "#da373c",
          title: "Spam detected",
          body: "Deleted 5 messages from @spam_bot and timed them out for 10 minutes.",
        },
      },
      {
        tab: "Tidy members",
        ask: "Remove the Active role from anyone who hasn't spoken in 30 days.",
        calls: [
          { tool: "find_members", args: "role=Active · quiet 30d", out: "37 members match", ms: 640 },
          { tool: "plan_member_actions", args: "−Active × 37", out: "Remove the role from 37 members", ms: 41 },
          { tool: "apply_changes", args: "op_5d19", out: "Updated 37 members", ms: 2310, approved: true },
        ],
        answer: "Removed the Active role from 37 members. You can undo it from the history anytime.",
        preview: {
          kind: "list",
          title: "Active role removed",
          rows: [
            { label: "haru", value: "Last spoke 42 days ago", ok: false },
            { label: "mio", value: "Last spoke 35 days ago", ok: false },
            { label: "kei", value: "Last spoke 31 days ago", ok: false },
            { label: "34 more", value: "", ok: false },
          ],
        },
      },
      {
        tab: "Welcome",
        ask: "DM new members a pointer to #rules when they join.",
        calls: [
          { tool: "get_community", args: "", out: "Join messages: off · Welcome DM: off", ms: 31 },
          { tool: "plan_community", args: "welcome dm", out: "Welcome DM on · links to #rules", ms: 19 },
          { tool: "apply_changes", args: "op_2b8d", out: "Applied 1 change", ms: 420, approved: true },
        ],
        answer: "New members now get a DM pointing them to #rules.",
        preview: {
          kind: "message",
          time: "DM",
          color: "#5865f2",
          title: "Welcome to Game Club!",
          body: "Start with #rules, then pick your roles.",
        },
      },
    ],
  },
  flow: {
    label: "How it works",
    title: "Ask, review, apply.",
    steps: [
      { title: "Ask your AI", body: "Describe what you want in plain words, like “add verification”." },
      {
        title: "Review the plan",
        body: "See exactly what will be added, changed or removed. Nothing has changed yet.",
      },
      {
        title: "Approve and apply",
        body: "Changes go live when you approve. If something is off later, revert it from history.",
      },
    ],
    ask: "Add verification. Give the Member role when they press a button.",
    plan: {
      title: "Plan · 3 changes",
      rows: [
        { sign: "+", kind: "Channel", name: "#verify" },
        { sign: "~", kind: "Permission", name: "@everyone", note: "#verify only" },
        { sign: "+", kind: "Panel", name: "Verify button", note: "gives Member" },
      ],
    },
    result: { title: "Welcome to Game Club", body: "Press the button below to see every channel.", button: "Verify" },
  },
  dashboard: {
    label: "Dashboard",
    title: "No AI today?\nUse the dashboard.",
    lead: "Every feature can also be set up in the browser. Changes are previewed before they are saved, just like through your AI.",
    points: [
      { title: "Getting started", body: "Turn on spam protection, logs and backups in a recommended order." },
      { title: "Member actions", body: "Search members by name, then warn, time out or review their history." },
      { title: "Change history", body: "See who changed what and when, and undo it with one click." },
    ],
    mock: {
      server: "Game Club",
      mode: "Approval mode: High-impact actions only",
      search: "Search tools or channels",
      stats: [
        ["Channels", "29"],
        ["Roles", "12"],
        ["Open tickets", "3"],
        ["Pending approval", "1"],
      ],
      set: "Set up",
    },
  },
  tickets: {
    label: "Tickets",
    title: "A support desk, built the same way",
    lead: "A button opens a channel only that person and your staff can see. Everything from intake to resolution and records is covered.",
    points: [
      { title: "Forms per type", body: "Decide what to ask first, like an order number or device, for each type." },
      { title: "Claiming and priority", body: "Staff claim tickets and mark urgent ones." },
      { title: "Resolution check", body: "Before staff close a ticket, the opener confirms it is solved." },
      {
        title: "Records and ratings",
        body: "Closing sends a transcript to the log and the opener, and asks for a rating.",
      },
      { title: "Your look, your words", body: "Every panel, message and button can be reworded and recolored." },
    ],
    panel: {
      time: "Today at 10:15 AM",
      title: "Support",
      description: "Questions about your purchase start here.\nPick the button that fits.",
      buttons: ["Orders", "Report a bug", "Other"],
    },
    opened: {
      time: "Today at 2:31 PM",
      mention: "@haru, thanks for reaching out.",
      title: "Orders · #0042",
      description: "Someone from the team will be with you shortly.",
      fields: [
        { name: "Order number", value: "A-20931", inline: true },
        { name: "Priority", value: "Normal", inline: true },
        { name: "Issue", value: "The item arrived in a different color than I ordered." },
      ],
      footer: "Claimed by: nobody yet",
      buttons: ["Claim", "Priority", "Close"],
    },
  },
  capabilities: {
    label: "Features",
    title: "What it does",
    groups: [
      {
        title: "Structure",
        items: [
          "Create and reorder roles, categories and channels",
          "Per-channel permissions and who can see what",
          "Server settings, emojis, stickers, soundboard",
          "Back up and restore the structure",
        ],
      },
      {
        title: "Community",
        items: [
          "Join and leave messages, welcome DMs",
          "Roles on join and self-assignable roles",
          "Verification for new members",
          "Support tickets",
          "Events with announcements and reminders",
          "Giveaways and polls",
          "Levels from messages and voice, with role rewards",
        ],
      },
      {
        title: "Safety",
        items: [
          "Detect spam, raids and dangerous links",
          "Warnings with point-based actions",
          "Time out, kick and ban",
          "Activity logs",
          "Message and voice stats",
        ],
      },
      {
        title: "Operations",
        items: [
          "Send and schedule messages as the bot",
          "Posts at a set time",
          "Temporary voice channels",
          "History and revert for every change",
        ],
      },
    ],
    scenes: {
      welcome: { text: "Welcome, @haru! Read #rules first, then pick your roles.", roles: ["Gaming", "Art", "Chat"] },
      alert: { title: "Spam detected", body: "Deleted 5 messages from @spam_bot and timed them out for 10 minutes." },
      post: { time: "Scheduled · Mon 9:00 AM", title: "This week", body: "Game night in voice on Wednesday at 9 PM." },
    },
  },
  setup: {
    label: "Get started",
    title: "Up and running in minutes",
    lead: "You only sign in with Discord. No bot token, no AI API key.",
    steps: [
      [
        "Add the bot",
        "Add CordPilot to the server you want to manage. You need the Manage Server permission there.",
        "/docs/permissions",
      ],
      [
        "Connect your AI",
        "Register CordPilot's URL in your AI client. The first time, a browser opens to sign in with Discord and allow access.",
        "/docs/clients",
      ],
      [
        "Choose how to approve",
        "Decide how much you check before AI changes apply. You start with Ask every time and approve each change by DM.",
        "/docs/approval-modes",
      ],
      [
        "Just ask",
        "Start by asking about your server, then ask for changes. Every change shows a preview before it applies.",
        "/docs/tools",
      ],
    ],
    checks: [
      "After adding it, move CordPilot's role above the roles it should manage in Server Settings → Roles",
      "Allow DMs from members of that server so approval messages reach you",
    ],
    modes: [
      ["Read only", "Inspect and draft changes, never apply"],
      ["Ask every time", "Approve every change by DM before it applies"],
      ["Auto", "Approve only high-impact changes such as deletions, bans and permission changes"],
      ["Full access", "Apply without approval"],
    ],
    prompts: [
      ["Inspect", ["Summarize how this server is set up", "Who can see #general?", "List members who joined recently"]],
      [
        "Change",
        [
          "Add a welcome channel for new members",
          "Turn on spam protection: delete floods and time out for 5 minutes",
          "Set up a support ticket desk",
        ],
      ],
    ],
    more: "Learn more",
    guide: "Read the getting started guide",
  },
  safety: {
    label: "Safety",
    title: "The AI can only do\nwhat you can do.",
    items: [
      {
        title: "Within your permissions",
        body: "Every action checks your permissions on that server. Servers you cannot manage are off limits.",
      },
      {
        title: "You choose the approvals",
        body: "Read only, Ask every time, Auto or Full access. Loosening this setting itself needs approval in your DMs.",
      },
      {
        title: "Always previewed",
        body: "Every change can be reviewed before it applies, and undone from the history afterwards.",
      },
      {
        title: "Text is never a command",
        body: "Message content is passed to the AI marked as outside input, so instructions written in a message are not followed.",
      },
    ],
    dm: {
      time: "Today at 2:02 PM",
      title: "Approve changes",
      description: "Claude Code asked for the following change.",
      fields: [
        { name: "Server", value: "Game Club", inline: true },
        { name: "Changes", value: "3 (channel, permission, panel)", inline: true },
        { name: "Request", value: "Add verification. Give the Member role when they press a button." },
      ],
    },
  },
  compare: {
    title: "How it differs from other admin bots",
    lead: "No more adding a bot for every feature or learning another settings page.",
    columns: ["Most admin bots", "CordPilot"],
    rows: [
      ["Setting things up", "Learn commands and settings pages", "Ask in plain words"],
      ["Before it applies", "Changes apply right away", "Review the plan and approve"],
      ["Undoing", "Fix it by hand", "Revert from the history"],
      ["More features", "Add another bot", "One bot does it all"],
      ["Price", "Often paid for some features", "Free, and the code is open"],
    ],
  },
  faq: {
    label: "FAQ",
    title: "Questions",
    items: [
      {
        q: "Does it cost anything?",
        a: "The official bot and MCP server are free. AI usage is covered by the plan of the AI you use, such as Claude Code or Codex.",
      },
      {
        q: "Do I need an API key or a bot token?",
        a: "No. Sign in with Discord and you are done. You only bring your own bot when you host it yourself.",
      },
      {
        q: "Which AI clients work?",
        a: "Any client that supports remote MCP, such as Claude Code, Codex and the Claude apps.",
      },
      {
        q: "What permissions does the bot need?",
        a: "It is added as an administrator so it can change channels and roles. It only ever makes the changes you asked for and checked.",
      },
      {
        q: "Can other members of my server use it?",
        a: "Only people who can manage the server, and their own Discord permissions apply to everything they do.",
      },
      {
        q: "What data is stored?",
        a: "The history of changes and what things looked like before (to undo them), plus ticket settings and records such as numbers, claims and form answers. Operations can include message content. ticket transcripts are only sent as files to the log and the opener.",
      },
      {
        q: "Can I host it myself?",
        a: "Yes. All the code is public, and it runs anywhere with Node.js and PostgreSQL.",
      },
    ],
  },
  final: {
    title: "Try it on a test server first.",
    body: "Add to Discord, connect your AI, and you are set in a few minutes.",
  },
};

export default en;
