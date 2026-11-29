import { REST } from "@discordjs/rest";
import { GatewayIntentBits, Routes, type APIApplication } from "discord.js";

const MEMBERS = (1 << 14) | (1 << 15);
const CONTENT = (1 << 18) | (1 << 19);

export interface Capabilities {
  intents: GatewayIntentBits[];
  members: boolean;
  messageContent: boolean;
}

// Requesting a privileged intent that is off in the Developer Portal makes login fail, so only ask for enabled ones.
export async function detectCapabilities(token: string): Promise<Capabilities> {
  const app = (await new REST({ version: "10" }).setToken(token).get(Routes.currentApplication())) as APIApplication;
  const flags = app.flags ?? 0;
  const members = (flags & MEMBERS) !== 0;
  const messageContent = (flags & CONTENT) !== 0;
  return {
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      ...(members ? [GatewayIntentBits.GuildMembers] : []),
      ...(messageContent ? [GatewayIntentBits.MessageContent] : []),
    ],
    members,
    messageContent,
  };
}
