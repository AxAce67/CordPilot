import { t } from "../i18n";
import type { REST } from "@discordjs/rest";
import type { Plan, Step } from "../plan";
import { safeFailure } from "../failure";
import { actionSteps } from "./actions";
import {
  createApplier,
  type ApplyOptions,
  type Applier,
  type Handlers,
  type StepOutput,
  type StepResult,
} from "./context";
import { featureSteps } from "./features";
import { memberSteps } from "./members";
import { moduleSteps } from "./modules";
import { structureSteps } from "./structure";

export interface ApplyResult {
  error?: string;
  ok: boolean;
  results: StepResult[];
}

const handlers: Handlers<Step["op"]> = {
  ...structureSteps,
  ...memberSteps,
  ...actionSteps,
  ...moduleSteps,
  ...featureSteps,
};

export async function applyPlan(rest: REST, plan: Plan, opts: ApplyOptions = {}): Promise<ApplyResult> {
  const base = createApplier(rest, plan, opts);
  const results: StepResult[] = [];
  for (const [index, step] of plan.steps.entries()) {
    const why = "reason" in step && step.reason ? `${opts.reason}: ${step.reason}` : opts.reason;
    const run = handlers[step.op] as (a: Applier, step: Step) => Promise<StepOutput | void>;
    try {
      results.push({ index, ok: true, ...(await run({ ...base, why }, step)) });
    } catch (e) {
      results.push({ index, ok: false, error: safeFailure(e) });
      return { ok: false, results };
    }
    try {
      await opts.onProgress?.(results);
    } catch {
      return { ok: false, results, error: t("Stopped because the progress could not be saved") };
    }
  }
  return { ok: true, results };
}
