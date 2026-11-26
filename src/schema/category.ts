import { z } from "zod";

/**
 * The rule category enum.
 *
 * The first 28 values are carried over unchanged from the source app's
 * rule-category enum: 15 original formatting/procedural values plus 13
 * added for deadline, pleading, and jurisdictional rules.
 *
 * `PRETRIAL_DEADLINE` (value 29) is added by this standalone port for
 * deadlines counted back from a trial date (Uniform Pretrial Scheduling
 * Order, Rule 1:19). The source enum had no category for them.
 */
export const RULE_CATEGORIES = [
  // ── Formatting / procedure (15 — original) ────────────────────────────────
  "PAGE_LIMITS",
  "FONT_FORMATTING",
  "MARGINS",
  "LINE_SPACING",
  "FILING_REQUIREMENTS",
  "CERTIFICATE_OF_SERVICE",
  "TABLE_OF_AUTHORITIES",
  "EXHIBIT_FORMATTING",
  "MOTION_PRACTICE",
  "BRIEFING_SCHEDULE",
  "ECF_REQUIREMENTS",
  "CAPTION_FORMAT",
  "SIGNATURE_BLOCK",
  "PROPOSED_ORDER",
  "OTHER",
  // ── Layer 3 additions (13 — added 2026-04-27) ─────────────────────────────
  "STATUTE_OF_LIMITATIONS",
  "RESPONSIVE_PLEADING_DEADLINE",
  "DISCOVERY_RESPONSE_DEADLINE",
  "SERVICE_DEADLINE",
  "APPEAL_DEADLINE",
  "EXPERT_DISCLOSURE_DEADLINE",
  "NOTICE_OF_CLAIM_REQUIREMENT",
  "PLEADING_REQUIREMENT",
  "JURISDICTIONAL_REQUIREMENT",
  "ELEMENT_REQUIREMENT",
  "VENUE_RULE",
  "SUBJECT_MATTER_JURISDICTION",
  "PERSONAL_JURISDICTION",
  // ── Standalone-port addition ───────────────────────────────────────────────
  "PRETRIAL_DEADLINE",
] as const;

export const RuleCategory = z.enum(RULE_CATEGORIES);
export type RuleCategory = z.infer<typeof RuleCategory>;

/** Categories whose structuredRule payload is a deadline computation. */
export const DEADLINE_CATEGORIES = [
  "STATUTE_OF_LIMITATIONS",
  "RESPONSIVE_PLEADING_DEADLINE",
  "DISCOVERY_RESPONSE_DEADLINE",
  "SERVICE_DEADLINE",
  "APPEAL_DEADLINE",
  "EXPERT_DISCLOSURE_DEADLINE",
  "PRETRIAL_DEADLINE",
] as const satisfies readonly RuleCategory[];

export type DeadlineCategory = (typeof DEADLINE_CATEGORIES)[number];

/** Categories whose structuredRule payload is an element/pleading requirement. */
export const PLEADING_CATEGORIES = [
  "PLEADING_REQUIREMENT",
  "ELEMENT_REQUIREMENT",
  "NOTICE_OF_CLAIM_REQUIREMENT",
] as const satisfies readonly RuleCategory[];

export type PleadingCategory = (typeof PLEADING_CATEGORIES)[number];

/** Categories whose structuredRule payload describes a jurisdictional/venue rule. */
export const JURISDICTIONAL_CATEGORIES = [
  "JURISDICTIONAL_REQUIREMENT",
  "VENUE_RULE",
  "SUBJECT_MATTER_JURISDICTION",
  "PERSONAL_JURISDICTION",
] as const satisfies readonly RuleCategory[];

export type JurisdictionalCategory = (typeof JURISDICTIONAL_CATEGORIES)[number];

/** Categories whose structuredRule payload is a formatting constraint. */
export const FORMATTING_CATEGORIES = [
  "PAGE_LIMITS",
  "FONT_FORMATTING",
  "MARGINS",
  "LINE_SPACING",
  "FILING_REQUIREMENTS",
  "CERTIFICATE_OF_SERVICE",
  "TABLE_OF_AUTHORITIES",
  "EXHIBIT_FORMATTING",
  "MOTION_PRACTICE",
  "BRIEFING_SCHEDULE",
  "ECF_REQUIREMENTS",
  "CAPTION_FORMAT",
  "SIGNATURE_BLOCK",
  "PROPOSED_ORDER",
  "OTHER",
] as const satisfies readonly RuleCategory[];

export type FormattingCategory = (typeof FORMATTING_CATEGORIES)[number];

export function isDeadlineCategory(c: RuleCategory): c is DeadlineCategory {
  return (DEADLINE_CATEGORIES as readonly string[]).includes(c);
}
export function isPleadingCategory(c: RuleCategory): c is PleadingCategory {
  return (PLEADING_CATEGORIES as readonly string[]).includes(c);
}
export function isJurisdictionalCategory(
  c: RuleCategory,
): c is JurisdictionalCategory {
  return (JURISDICTIONAL_CATEGORIES as readonly string[]).includes(c);
}
export function isFormattingCategory(c: RuleCategory): c is FormattingCategory {
  return (FORMATTING_CATEGORIES as readonly string[]).includes(c);
}
