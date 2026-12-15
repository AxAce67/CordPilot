import { intentStatus, type Ctx } from "@cordpilot/core";
import { GatewayIntentBits } from "discord.js";

interface Capabilities {
  intents: GatewayIntentBits[];
  members: boolean;
  messageContent: boolean;
}

// Requesting a privileged intent that is off in the Developer Portal makes login fail, so only ask for enabled ones.
export async function detectCapabilities(rest: Ctx["rest"]): Promise<Capabilities> {
  const { members, messageContent } = await intentStatus(rest);
  return {
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.GuildVoiceStates,
      GatewayIntentBits.GuildModeration,
      GatewayIntentBits.GuildScheduledEvents,
      ...(members ? [GatewayIntentBits.GuildMembers] : []),
      ...(messageContent ? [GatewayIntentBits.MessageContent] : []),
    ],
    members,
    messageContent,
  };
}
