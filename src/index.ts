/**
 * virginia-deadline-calculator — Virginia civil-litigation deadline rules,
 * court-day calendar, deadline evaluator, and a case-level calculator.
 *
 * Pure logic. No DB, no network, no clock reads. Rules/data as of the
 * source snapshot (Nov 2026); none verified. Not legal advice.
 */

export * from "./schema/index.js";
export * from "./calendar/index.js";
export * from "./evaluator/index.js";
export * from "./rules/index.js";
export * from "./calculator/index.js";
export { RULE_TEXT, RULE_TEXT_SOURCE, type RuleTextExcerpt } from "./data/rule-text.js";
export * as legacyRuleEngine from "./compat/rule-engine.js";

export const VERSION = "0.1.0" as const;
export const DATA_AS_OF = "AttorneyOS snapshot, Nov 2026" as const;
