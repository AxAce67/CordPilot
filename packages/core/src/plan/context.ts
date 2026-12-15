import { t, type Key } from "../i18n";
import { fromBits, has } from "../permissions";
import { compareRoles, type AccessSnapshot, type Principal, type SnapRole, type Snapshot } from "../snapshot";
import type { Issue } from "./types";

interface Party {
  who: string;
  perms: bigint;
  principal: Principal;
}

export class PlanContext<T extends AccessSnapshot = Snapshot> {
  readonly issues: Issue[] = [];
  readonly specRoles = new Map<string, string | null>();
  readonly claimedRoles = new Set<string>();
  readonly claimedChannels = new Set<string>();
  private readonly parties: Party[];

  constructor(readonly snap: T) {
    const party = (who: string, p: Principal) => ({ who, perms: BigInt(p.permissions), principal: p });
    this.parties = [party("Bot", snap.bot), ...(snap.actor ? [party(t("You"), snap.actor)] : [])];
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
    this.error(
      t("{label} matches more than one. Use an ID ({matches})", {
        label,
        matches: matches.map((m) => m.id).join(", "),
      }),
    );
    return null;
  }

  whoCannotManage(role: SnapRole): string | undefined {
    return this.parties.find(({ principal: p }) => {
      if (this.snap.guild.ownerId === p.userId) return false;
      return p.topRole === null || compareRoles(role, p.topRole) >= 0;
    })?.who;
  }

  whoCannotModerate(targetUserId: string, targetRoleIds: string[]): string | undefined {
    const roles = this.snap.roles.filter((r) => targetRoleIds.includes(r.id));
    const top = roles.reduce<SnapRole | undefined>(
      (best, r) => (!best || compareRoles(r, best) > 0 ? r : best),
      undefined,
    );
    return this.parties.find(({ principal: p }) => {
      if (p.userId === targetUserId || this.snap.guild.ownerId === targetUserId) return true;
      if (this.snap.guild.ownerId === p.userId) return false;
      if (p.topRole === null) return true;
      return top !== undefined && compareRoles(top, p.topRole) >= 0;
    })?.who;
  }

  checkGrantable(bits: bigint, label: string) {
    for (const { who, perms } of this.parties) {
      const missing = bits & ~perms;
      if (missing !== 0n)
        this.error(
          t("{label}: permissions that {who} lacks can't be granted ({missing})", {
            label,
            who,
            missing: fromBits(missing).join(", "),
          }),
        );
    }
  }

  requirePermission(flag: bigint, name: Key) {
    for (const { who, perms } of this.parties) {
      if (!has(perms, flag)) this.error(t("{who} lacks the {name} permission", { who, name: t(name) }));
    }
  }
}
