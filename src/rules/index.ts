import { isDeadlineRule, type Rule } from "../schema/rule.js";
import { vaCoreRules } from "./va-core-rules.js";
import { vaTrialRules } from "./va-trial-rules.js";

export { vaCoreRules } from "./va-core-rules.js";
export { vaTrialRules } from "./va-trial-rules.js";
export * from "./review.js";

/** Every deadline-category rule the calculator runs: seed deadlines + trial-date rules. */
export const vaDeadlineRules: Rule[] = [
  ...vaCoreRules.filter(isDeadlineRule),
  ...vaTrialRules,
];
