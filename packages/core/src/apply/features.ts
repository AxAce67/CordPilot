import type { Ctx } from "../access";
import { t } from "../i18n";
import { deleteLevels, setLevel } from "../levels";
import { deleteGiveaway, endGiveaway, openGiveaway, rerollGiveaway } from "../modules/giveaways";
import { createPoll } from "../modules/polls";
import type { Applier, FeatureStep, Handlers, StepOutput } from "./context";

async function feature({ opts }: Applier, step: FeatureStep) {
  if (!opts.runFeature) throw new Error(t("Could not save the settings"));
  return opts.runFeature(step);
}

export const featureSteps: Handlers<FeatureStep["op"]> = {
  create_giveaway: feature,
  end_giveaway: feature,
  reroll_giveaway: feature,
  delete_giveaway: feature,
  create_poll: feature,
  set_level: feature,
  delete_levels: feature,
};

export async function runFeature(ctx: Ctx, guild: string, step: FeatureStep): Promise<StepOutput | void> {
  switch (step.op) {
    case "create_giveaway":
      return openGiveaway(ctx, guild, step);
    case "end_giveaway":
      return endGiveaway(ctx, guild, step.id);
    case "reroll_giveaway":
      return rerollGiveaway(ctx, guild, step.id, step.user);
    case "delete_giveaway":
      return deleteGiveaway(ctx, guild, step.id);
    case "create_poll":
      return createPoll(ctx, guild, step);
    case "set_level":
      return setLevel(ctx, guild, step);
    case "delete_levels":
      return deleteLevels(ctx, guild);
  }
}
