import { CONTACT, type LegalText } from "./types";

const en: LegalText = {
  contact: [
    "Contact us through ",
    ". Issues are public, so never include personal information, tokens or webhook URLs. For privacy requests, just say you would like to be contacted.",
  ],
  terms: {
    title: "Terms of Service",
    lead: 'These terms set out how you may use CordPilot (the "Service"), provided by Aki (the "Operator") at cordpilot.aki.sh. By using the Service you agree to these terms. The Japanese version prevails if the two differ.',
    sections: [
      {
        title: "The Service",
        body: [
          'The Service consists of the Discord bot run by the Operator (the "hosted bot"), the remote MCP server and the dashboard. It drafts changes to Discord servers from AI client requests or dashboard actions and applies them as you approve.',
          'CordPilot\'s source code is available under the MIT License. Instances you set up yourself ("self-hosted instances") are run by whoever set them up, and these terms do not apply to them.',
        ],
      },
      {
        title: "Cost",
        body: [
          "The Service is free.",
          "If that changes, we will announce it on the site in advance. You will never be charged without agreeing.",
          "Fees and terms for the AI clients you connect are set by their providers.",
        ],
      },
      {
        title: "Accounts",
        body: [
          "You sign in with your Discord account and are responsible for keeping it secure.",
          "You choose which AI clients to allow, and should disconnect them in Account settings when no longer needed.",
        ],
      },
      {
        title: "Your responsibilities",
        body: [
          "Use the Service only on servers you are authorized to manage on Discord.",
          "Review changes before applying them. You choose the approval mode and which changes to approve, and you are responsible for the results.",
          "Some changes, such as deletions, bans and kicks, cannot be undone. Keep your own copies of important information.",
          "Follow Discord's Terms of Service, Developer Policy, Community Guidelines and applicable law.",
        ],
      },
      {
        title: "Telling your members",
        body: [
          "Logs, tickets, verification, warnings and similar features record information about server members. Server administrators who use them should tell members what is recorded and who can see it.",
        ],
      },
      {
        title: "Prohibited use",
        body: [
          [
            "Use that breaks the law, public order or Discord's terms",
            "Using the Service on servers you are not authorized to manage",
            "Spam, harassment, impersonation or unauthorized data collection",
            "Attempting to bypass authentication, approvals or limits",
            "Unauthorized access to, attacks on, or excessive load on the Service or its servers",
            "Anything else the Operator judges to interfere with running the Service",
          ],
        ],
      },
      {
        title: "AI clients and other services",
        body: [
          "AI clients such as Claude and ChatGPT are third-party services governed by their providers' terms and privacy policies.",
          "The Operator does not guarantee that plans or answers produced by AI are correct. Always review them before applying.",
          "The Service runs on Discord's API. Changes or outages at Discord may make features unavailable.",
        ],
      },
      {
        title: "Changes, interruptions and termination",
        body: [
          "The Operator may change, suspend or end all or part of the Service without notice for maintenance, incidents, abuse or other reasons.",
          "Scheduled posts, repeating deliveries, alerts and approval DMs are not guaranteed to arrive at a specific time.",
        ],
      },
      {
        title: "Suspension",
        body: [
          "If you break or are likely to break these terms, the Operator may suspend your use of the Service and remove the hosted bot from servers without notice.",
        ],
      },
      {
        title: "Disclaimer",
        body: [
          "The Service is provided as is, without any warranty of fitness for a purpose or of error-free, uninterrupted operation.",
          "Except in cases of the Operator's intent or gross negligence, the Operator is not liable for damages to you or others arising from use of the Service.",
          "This does not apply where the law, including Japan's Consumer Contract Act, does not allow it.",
        ],
      },
      {
        title: "Changes to these terms",
        body: [
          "The Operator may change these terms. Changes and their effective date will be posted on this page. Using the Service on or after that date means you accept the changed terms.",
        ],
      },
      {
        title: "Governing law and jurisdiction",
        body: [
          "These terms are governed by the laws of Japan. The district court with jurisdiction over the Operator's address has exclusive jurisdiction in the first instance.",
        ],
      },
      { title: "Contact", body: [CONTACT] },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    lead: 'Aki (the "Operator") handles information about users and Discord server members in CordPilot (the "Service") as described here. Self-hosted instances are governed by whoever runs them. The Japanese version prevails if the two differ.',
    sections: [
      {
        title: "What we collect",
        body: [
          "The Service collects:",
          [
            "Discord account information: user ID, username, display name, email address, avatar, and the servers you are in with your permissions",
            "Sign-in and connection data: authentication cookies, sessions, IP addresses, browser information, encrypted Discord access tokens, and names and consents of connected AI clients",
            "Language setting: the language you chose, used for the site, the bot's replies and the results AI clients receive",
            "Operation records: plans, input from AI clients or the dashboard, prior state, results and errors. These can include message contents, attachments and delivery schedules",
            "Feature records: tickets (opener, form answers, assignees, ratings, close reasons), verification (member and reviewer IDs, join time, method and result), detections (user and channel IDs, time, rule, response), warnings and staff notes, logs, workflow and command runs, structure backups",
            "Discord events the bot receives: depending on the features administrators enable, messages, joins and leaves, role and voice changes and so on",
            "Usage totals: the number of messages and the time in voice per channel and hour, without who wrote them or their contents",
            "Temporary voice channel records: the IDs of the room and its owner",
            "Giveaway and poll records: the IDs of members who entered, the IDs and display names of winners, and the IDs of poll messages",
            "Levels (if administrators enable them): each member's user ID, display name and XP, without message contents",
          ],
          "Drafts, templates and the theme preference stay in your browser and are not sent to the Operator.",
        ],
      },
      {
        title: "How we use it",
        body: [
          [
            "Signing you in, identifying you and checking your permissions in each server",
            "Drafting, approving, applying and reverting changes, and showing their history",
            "Providing the features administrators enable (tickets, verification, security, logs, automation, backups, deliveries)",
            "Preventing abuse, investigating incidents and improving the Service",
          ],
        ],
      },
      {
        title: "What AI clients receive",
        body: [
          "AI clients you allow receive the results of the tools they call. Results can include server structure, member information and recent messages.",
          "How AI clients and their providers handle that information is governed by their policies. Check what is shared and how long it is kept before using them.",
          "Webhook URLs are never shown in AI conversations; they are sent to your DMs instead.",
        ],
      },
      {
        title: "Sharing and other services",
        body: [
          "We do not share personal information with third parties without consent, except as required by law.",
          "The Service uses:",
          [
            "Discord: sign-in, server operations, sending and receiving messages",
            "Cloudflare Turnstile: bot checks when verification uses the web check",
            "Server and database hosting providers: running the Service",
          ],
        ],
      },
      {
        title: "Retention",
        body: [
          [
            "Sign-in sessions: 30 days from renewal",
            "Logs: the number of days administrators choose (1–365)",
            "Verification records: until 30 days after the deadline; daily member counts for about 180 days",
            "Message and voice totals per channel: about 180 days",
            "Giveaways: 30 days after they end; poll records: about 60 days",
            "Levels: until 30 days after the member leaves the server; for current members, until administrators delete them",
            "User IDs for command cooldowns: about one day",
            "Workflow and command runs: 30 days",
            "Structure backups: up to the number of copies administrators choose",
            "Language setting, operation records, warnings and notes, detections and ticket records: not deleted automatically",
          ],
          "Expired data is removed while the bot is running. Retention does not apply to logs or transcripts already posted to Discord channels.",
        ],
      },
      {
        title: "Deletion and access requests",
        body: [
          "Signing out or removing the hosted bot from a server does not delete stored records.",
          "You can disconnect AI clients at any time in Account settings.",
          "To request access to, correction of or deletion of your information, contact us below. We will verify your identity and respond as required by law. Records needed to run a server, such as the history of actions on other members, are handled in consultation with the server's administrators.",
          "Information kept by Discord or AI client providers is subject to their own procedures.",
        ],
      },
      {
        title: "Security",
        body: [
          "Discord access tokens are stored encrypted. Cookies, auth headers, OAuth query strings and webhook URLs are never written to logs.",
          "Every action checks the acting person's current Discord permissions first.",
        ],
      },
      {
        title: "Cookies",
        body: ["Cookies are used only to keep you signed in. No advertising or analytics cookies are used."],
      },
      { title: "Age", body: ["The Service is for people old enough to use Discord."] },
      { title: "Changes to this policy", body: ["Changes and their effective date will be posted on this page."] },
      { title: "Contact", body: [CONTACT] },
    ],
  },
};

export default en;
