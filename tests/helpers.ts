import { calculateDeadlines, type CalculateInput, type CalculatedDeadline } from "../src/index.js";

export function calc(events: CalculateInput["events"], opts: Partial<CalculateInput> = {}) {
  return calculateDeadlines({ asOf: "2026-04-27", events, ...opts });
}

export function row(result: ReturnType<typeof calc>, ruleId: string): CalculatedDeadline {
  const d = result.deadlines.find((x) => x.ruleId === ruleId);
  if (!d) throw new Error(`no deadline for ${ruleId}; got ${result.deadlines.map((x) => x.ruleId).join(", ")}`);
  return d;
}

export const SOL_PI = "VA-CODE-8.01-243-A-SOL-PI";
export const RPD = "VA-RULE-3.8-RESPONSIVE-PLEADING";
