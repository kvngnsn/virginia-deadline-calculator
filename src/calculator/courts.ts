import type { Rule } from "../schema/rule.js";

export type CourtKey = "va-circuit" | "va-gdc" | "federal-va";

export interface CourtDefinition {
  key: CourtKey;
  label: string;
  /** Shown with the results. */
  notes: string[];
}

/**
 * Court choices and which rules each one runs. This mapping belongs to the
 * calculator, not the source app (the source filtered by a state code only).
 */
export const COURTS: readonly CourtDefinition[] = [
  {
    key: "va-circuit",
    label: "Virginia circuit court",
    notes: [
      "Runs every Virginia rule in the set. Trial-date deadlines come from the Uniform Pretrial Scheduling Order and apply only if the court entered it.",
    ],
  },
  {
    key: "va-gdc",
    label: "Virginia general district court",
    notes: [
      "Shows statutes of limitations only. Rules 3:1 and 4:0 apply Parts Three and Four to circuit courts, and the source rule set has no general district court procedural deadlines.",
    ],
  },
  {
    key: "federal-va",
    label: "U.S. district court in Virginia",
    notes: [
      "Shows the source set's one federal rule (Fed. R. Civ. P. 12(a)(1)(A)(i)) plus Virginia statutes of limitations. Other federal deadlines are not in the source rule set. Confirm which law governs the limitations period.",
    ],
  },
];

export function courtDefinition(key: CourtKey): CourtDefinition {
  const c = COURTS.find((x) => x.key === key);
  if (!c) throw new Error(`Unknown court: ${key}`);
  return c;
}

const isVa = (r: Rule) => r.jurisdictions.includes("VA");
const isUs = (r: Rule) => r.jurisdictions.some((j) => j === "US" || j.startsWith("US-"));
const isSol = (r: Rule) => r.category === "STATUTE_OF_LIMITATIONS";

/** Rules that run for a court. */
export function rulesForCourt(rules: readonly Rule[], court: CourtKey): Rule[] {
  switch (court) {
    case "va-circuit":
      return rules.filter(isVa);
    case "va-gdc":
      return rules.filter((r) => isVa(r) && isSol(r));
    case "federal-va":
      return rules.filter((r) => (isVa(r) && isSol(r)) || isUs(r));
  }
}

/** Holiday calendar for a rule: federal for federal rules, Virginia otherwise. */
export function calendarForRule(rule: Rule): "VA" | "US" {
  return isUs(rule) ? "US" : "VA";
}
