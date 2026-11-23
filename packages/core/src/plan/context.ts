import { fromBits } from "../permissions";
import { compareRoles, type SnapRole, type Snapshot } from "../snapshot";
import type { Issue } from "./types";

export class PlanContext {
  readonly issues: Issue[] = [];
  readonly botPerms: bigint;
  readonly specRoles = new Map<string, string | null>();
  readonly claimedRoles = new Set<string>();
  readonly claimedChannels = new Set<string>();

  constructor(readonly snap: Snapshot) {
    this.botPerms = BigInt(snap.bot.permissions);
  }

  error(message: string) {
    this.issues.push({ level: "error", message });
  }

  warn(message: string) {
    this.issues.push({ level: "warning", message });
  }

  // undefined = no match, null = ambiguous (error already reported).
  unique<T extends { id: string }>(matches: T[], label: string): T | undefined | null {
    if (matches.length <= 1) return matches[0];
    this.error(`${label}が複数あるため特定できません。IDで指定してください (${matches.map((m) => m.id).join(", ")})`);
    return null;
  }

  canManageRole(role: SnapRole): boolean {
    const { bot, guild } = this.snap;
    if (guild.ownerId === bot.userId) return true;
    return bot.topRole !== null && compareRoles(role, bot.topRole) < 0;
  }

  checkGrantable(bits: bigint, label: string) {
    const missing = bits & ~this.botPerms;
    if (missing !== 0n) this.error(`${label}: Bot自身が持っていない権限は付与できません (${fromBits(missing).join(", ")})`);
  }
}
