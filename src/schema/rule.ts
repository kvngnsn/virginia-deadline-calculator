import { z } from "zod";
import {
  RuleCategory,
  DEADLINE_CATEGORIES,
  PLEADING_CATEGORIES,
  JURISDICTIONAL_CATEGORIES,
  FORMATTING_CATEGORIES,
  isDeadlineCategory,
} from "./category.js";
import { RuleTrigger } from "./trigger.js";
import { TimeSpec } from "./time-spec.js";
import { RuleCondition } from "./condition.js";

// ── structuredRule payloads, one per category family ─────────────────────────

const DeadlineStructured = z.object({
  category: z.enum(DEADLINE_CATEGORIES),
  trigger: RuleTrigger,
  timeSpec: TimeSpec,
  /**
   * Free-text rule extensions / tolling notes. The deadline calculator
   * does NOT interpret these — they are surfaced to the human reviewer.
   * Example: "tolled while the plaintiff is a minor (Va. Code § 8.01-229)".
   */
  extensions: z.array(z.string()).default([]),
});
export type DeadlineStructured = z.infer<typeof DeadlineStructured>;

const PleadingStructured = z.object({
  category: z.enum(PLEADING_CATEGORIES),
  /** e.g., ['duty', 'breach', 'causation', 'damages'] for negligence. */
  requiredElements: z.array(z.string().min(1)).min(1),
  /** Optional human-readable gloss per element. */
  elementDescriptions: z.record(z.string(), z.string()).default({}),
});
export type PleadingStructured = z.infer<typeof PleadingStructured>;

const JurisdictionalStructured = z.object({
  category: z.enum(JURISDICTIONAL_CATEGORIES),
  jurisdictionalBasis: z.string().min(1),
  requirements: z.array(z.string().min(1)).min(1),
});
export type JurisdictionalStructured = z.infer<typeof JurisdictionalStructured>;

/**
 * Formatting rules carry an open-ended payload because they cover a wide
 * surface (page limits, font, margins, captions, signature blocks, etc.).
 * The Layer 3 evaluator treats these as opaque — they are passed through
 * to the format-checking layer unchanged (the source app's formatting
 * reader accepted many key spellings, so the payload stays open).
 */
const FormattingStructured = z
  .object({
    category: z.enum(FORMATTING_CATEGORIES),
  })
  .catchall(z.unknown());
export type FormattingStructured = z.infer<typeof FormattingStructured>;

// Each category gets its own object schema with the literal `category` value
// pinned, so the discriminated union can switch on the discriminator field.
// The spread-and-cast is necessary because z.discriminatedUnion's signature
// requires a non-empty tuple type — a spread alone is `T[]`, which TS can't
// prove is non-empty.
const STRUCTURED_OPTIONS = [
  ...DEADLINE_CATEGORIES.map((c) =>
    DeadlineStructured.extend({ category: z.literal(c) }),
  ),
  ...PLEADING_CATEGORIES.map((c) =>
    PleadingStructured.extend({ category: z.literal(c) }),
  ),
  ...JURISDICTIONAL_CATEGORIES.map((c) =>
    JurisdictionalStructured.extend({ category: z.literal(c) }),
  ),
  ...FORMATTING_CATEGORIES.map((c) =>
    FormattingStructured.extend({ category: z.literal(c) }),
  ),
];
type StructuredOption = (typeof STRUCTURED_OPTIONS)[number];

export const StructuredRule = z.discriminatedUnion(
  "category",
  STRUCTURED_OPTIONS as [StructuredOption, ...StructuredOption[]],
);
export type StructuredRule = z.infer<typeof StructuredRule>;

// ── Rule ────────────────────────────────────────────────────────────────────

/**
 * A single court rule (or judge order) in normalized form.
 *
 * Identity: `id` is a stable, human-readable slug. The convention used
 * by the seed fixtures is `<JURISDICTION>-<SOURCE>-<SECTION>-<TAG>`
 * (e.g., 'VA-CODE-8.01-243-A-SOL-PI'). The evaluator never parses the id
 * — it is opaque — but downstream tooling and audit logs read better
 * when ids encode the citation.
 *
 * Applicability triple:
 *   - jurisdictions: an inclusive list. A rule for "all of VA" lists
 *     ['VA']. A circuit-court-specific rule lists ['VA-Fairfax-Cir-19'].
 *     The applicability filter expands the case context's jurisdiction
 *     into its parent chain (e.g., 'VA-Fairfax-Cir-19' → ['VA-Fairfax-Cir-19',
 *     'VA-Fairfax', 'VA']) and matches if any overlap with this list.
 *   - appliesToDocuments: list of slugs from the document type catalog
 *     ('complaint', 'answer', 'motion_for_summary_judgment', ...). Empty
 *     means "all document types."
 *   - phase: list of case-phase slugs ('pre_lit', 'lit', 'post_lit').
 *     Empty means "all phases."
 *
 * Effective window:
 *   `effectiveFrom` and `effectiveUntil` are inclusive at the start,
 *   exclusive at the end. A rule with a null `effectiveUntil` is in
 *   force indefinitely.
 */
export const Rule = z
  .object({
    id: z.string().min(1),
    category: RuleCategory,
    citation: z.string().min(1),
    jurisdictions: z.array(z.string().min(1)).min(1),
    appliesToDocuments: z.array(z.string().min(1)).default([]),
    phase: z.array(z.string().min(1)).default([]),
    effectiveFrom: z.date().nullable().default(null),
    effectiveUntil: z.date().nullable().default(null),
    description: z.string().min(1),
    structuredRule: StructuredRule,
    sourceUrl: z.string().url().or(z.string().min(1)),
    /**
     * Optional extra applicability conditions checked after the coarse
     * (jurisdiction × document × phase × date) filter. Empty means
     * unconditional application within the coarse filter.
     */
    conditions: z.array(RuleCondition).default([]),
    /**
     * Citations of cases that have interpreted this rule. Hint to
     * downstream tooling — Layer 3 itself does not consume them.
     */
    interpretingCases: z.array(z.string()).default([]),
  })
  .refine((r) => r.category === r.structuredRule.category, {
    message: "Rule.category must equal Rule.structuredRule.category",
    path: ["structuredRule", "category"],
  });

export type Rule = z.infer<typeof Rule>;

/**
 * Convenience type guard for narrowing on a deadline rule. Reads the
 * top-level `category` (typed) — Zod's `.refine` guarantees it equals
 * `structuredRule.category`.
 */
export function isDeadlineRule(
  r: Rule,
): r is Rule & { structuredRule: DeadlineStructured } {
  return isDeadlineCategory(r.category);
}
