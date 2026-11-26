/**
 * Legacy rule engine — the trigger-token matcher the source app ran in
 * production over its database rule rows. Ported for compatibility and
 * for its trigger/subtype vocabulary; the main calculator does NOT use it.
 *
 * DIFFERENCES FROM THE MAIN EVALUATOR (source behavior, kept as-is):
 *   - no weekend/holiday rounding at all;
 *   - court_days are approximated as calendar days (with a note).
 * Use `calculateDeadlines` / `computeDeadlines` for real calculations.
 *
 * Inputs:
 *   - triggers:         canonical-tokenized anchor events
 *   - caseJurisdiction: 'VA' | 'MD' | 'DC' (or any state code)
 *   - docClass:         the source document's class (null for case-level triggers)
 *   - rules:            rule rows in the shape below
 *
 * Output: zero-or-more DerivedDeadline rows.
 *
 * No DB calls in here, no Date.now() under default — everything depends on
 * its inputs so the engine is unit-testable without mocking.
 *
 * Filters applied:
 *   1. Skip rules with empty jurisdictions array (scraper-tagging gap).
 *   2. Skip rules where caseJurisdiction not in the rule's jurisdictions.
 *   3. Skip rules whose ruleCategory isn't in IN_SCOPE_CATEGORIES
 *      (NOTICE_OF_CLAIM_REQUIREMENT and BRIEFING_SCHEDULE excluded —
 *      they use a requiredElements shape, not trigger/timeSpec).
 *   4. Skip rules whose structuredRule.trigger.kind != 'event'. Manual-kind
 *      rules are reported through `opts.onSkip` (the source logged them);
 *      null/date-kind silent.
 *   5. Skip rules whose trigger.eventType is not in the alias set for the
 *      canonical trigger token.
 *   6. Skip rules where documentType is non-empty AND doesn't match docClass.
 *      (In practice all VA/MD/DC in-scope rules have documentType='' today.)
 */

export const IN_SCOPE_CATEGORIES = [
  'STATUTE_OF_LIMITATIONS',
  'RESPONSIVE_PLEADING_DEADLINE',
  'DISCOVERY_RESPONSE_DEADLINE',
  'SERVICE_DEADLINE',
  'APPEAL_DEADLINE',
  'EXPERT_DISCLOSURE_DEADLINE',
] as const

export type InScopeCategory = typeof IN_SCOPE_CATEGORIES[number]

// 13 canonical eventTypes. Note `accrual` is a NARROW catch-all here —
// injury / death / occurrence are distinct buckets so the SOL fanout
// observed in the first backfill run (med-mal, defamation, insurance,
// wrongful-death rules all firing for a generic injury trigger) is gone.
export type CanonicalTriggerType =
  | 'injury'
  | 'death'
  | 'occurrence'
  | 'accrual'
  | 'filed'
  | 'served'
  | 'received'
  | 'order_entered'
  | 'judgment_entered'
  | 'issued'
  | 'denied'
  | 'dismissed'

const CANONICAL_TRIGGER_ALIASES: Record<CanonicalTriggerType, ReadonlyArray<string>> = {
  injury:           ['injury', 'accident'],
  death:            ['death'],
  occurrence:       ['occurrence', 'loss_inception'],
  // catch-all only — explicitly NOT injury/death/occurrence
  accrual:          ['accrual', 'accrues', 'accrued'],
  filed:            ['filed', 'filing'],
  served:           ['served', 'service', 'delivered'],
  received:         ['received', 'notice', 'notice_received'],
  order_entered:    ['order_entered', 'entered', 'entry_of_order'],
  judgment_entered: ['judgment_entered', 'judgment_rendered'],
  issued:           ['issued', 'decision_issued'],
  denied:           ['denied'],
  dismissed:        ['dismissed'],
}

const ALIAS_LOOKUP: Map<CanonicalTriggerType, Set<string>> = new Map(
  (Object.keys(CANONICAL_TRIGGER_ALIASES) as CanonicalTriggerType[]).map(
    (k) => [k, new Set(CANONICAL_TRIGGER_ALIASES[k])] as const,
  ),
)

// 18-token canonical subtype enum (LLM-facing). Two of these (notice,
// letter) intentionally have empty alias arrays — the LLM can park what
// it observed without firing rules. Skip > over-fire on ambiguous text.
export type CanonicalSubtype =
  | 'subpoena' | 'complaint' | 'summons' | 'interrogatories' | 'rfp' | 'rfa'
  | 'discovery' | 'counterclaim' | 'motion' | 'petition' | 'order'
  | 'judgment' | 'opinion' | 'demand' | 'counter_offer' | 'answer'
  | 'notice' | 'letter'

// Subtype substring patterns. Matched case-insensitively against the
// rule's eventSubtype string. Built conservatively from observed corpus
// in VA/MD/DC; expanded when concrete false negatives surface.
const SUBTYPE_ALIASES: Record<CanonicalSubtype, ReadonlyArray<string>> = {
  complaint: [
    'complaint',
    'summons_and_complaint',
    'commencement_of_action',
    'commencement_of_case',
    'commencement_of_civil_action',
    'civil_action',
    'service_of_process_completed',
    'service_of_process',
  ],
  summons:        ['summons'],
  subpoena:       ['subpoena', 'duces_tecum'],
  interrogatories:['interrogator'],
  rfp:            ['request for production', 'request_for_production'],
  rfa:            ['request for admission', 'request_for_admission'],
  // Umbrella when the LLM can't disambiguate — fires on any of the three.
  discovery: [
    'interrogator',
    'request_for_admission',
    'request_for_production',
    'request for admission',
    'request for production',
    'discovery',
  ],
  counterclaim: ['counterclaim'],
  // Strict split per calibration: motion stays motion-shaped, petition
  // stays petition-shaped — `petition for liquidation` is filed-shape,
  // wrong target for a motion trigger.
  motion:        ['motion'],
  petition:      ['petition'],
  order:         ['order', 'rule_to_show_cause'],
  judgment:      ['judgment'],
  opinion:       ['opinion'],
  demand:        ['demand'],
  // Matches no rule subtype in the current corpus — by design. Pressure-
  // relief valve so the LLM has a place to put "received the counter-offer
  // letter" without firing 16 unrelated received-rules.
  counter_offer: ['counter_offer', 'counter-offer', 'counteroffer'],
  answer: [
    'grounds_of_defense',
    'responsive pleading',
    'last pleading directed to the issue',
    'answer',
  ],
  // Empty by design — see comment above.
  notice:        [],
  letter:        [],
}

const SUBTYPE_LOOKUP: Map<CanonicalSubtype, ReadonlyArray<string>> = new Map(
  (Object.keys(SUBTYPE_ALIASES) as CanonicalSubtype[]).map(
    (k) => [k, SUBTYPE_ALIASES[k]] as const,
  ),
)

export const CANONICAL_SUBTYPES: ReadonlyArray<CanonicalSubtype> = Object.keys(SUBTYPE_ALIASES) as CanonicalSubtype[]

export interface RuleEngineTrigger {
  eventType: CanonicalTriggerType
  date: string  // ISO date or datetime
  source: 'case' | 'file'
  sourceDocId?: string | null
  /**
   * Canonical subtype from the 18-token enum, or null. Subtype-constrained
   * rules will not fire against a null-subtype trigger (skip with log).
   * The LLM is required to emit a subtype for received/served/filed/issued
   * triggers; case-level synthesized triggers carry PI-default subtypes.
   */
  eventSubtype?: CanonicalSubtype | null
}

/**
 * Minimal rule-row shape this engine reads (the source app's database row).
 */
export interface CourtRuleRow {
  id: string
  courtCode: string
  ruleCategory: string
  documentType: string | null
  jurisdictions: string[] | null
  ruleNumber: string | null
  ruleText: string
  structuredRule: unknown
}

export interface DerivedDeadline {
  ruleId: string
  /** "<HumanizedCategory> — <Citation>" — e.g. "Statute of Limitations — Va. Code § 8.01-243(A)". */
  name: string
  dueDate: Date
  /** Mapped to caseDeadlines.deadlineType enum. */
  category: 'STATUTE' | 'FILING' | 'DISCOVERY' | 'COURT' | 'EXPERT' | 'OTHER'
  isCritical: boolean
  citation: string
  ruleCategory: InScopeCategory
  /** Canonical token used at match time (for log/debug). */
  triggerType: CanonicalTriggerType
  triggerDate: string
  /** When the trigger came from a file, this is the fileId; null for case-level triggers. */
  triggerSourceDocId: string | null
  /** True when court_days was treated as calendar_days; written to notes. */
  approximationNote: string | null
}

interface ParsedTimeSpec {
  unit: 'calendar_days' | 'court_days' | 'months' | 'years' | string
  amount: number
  direction: 'after' | 'within' | 'before' | string
}

interface ParsedTrigger {
  kind: 'event' | 'manual' | 'date' | string
  eventType?: string
  eventSubtype?: string
}

interface ParsedStructuredRule {
  trigger?: ParsedTrigger
  timeSpec?: ParsedTimeSpec
}

const RULE_CATEGORY_TO_DEADLINE_TYPE: Record<InScopeCategory, DerivedDeadline['category']> = {
  STATUTE_OF_LIMITATIONS: 'STATUTE',
  RESPONSIVE_PLEADING_DEADLINE: 'FILING',
  SERVICE_DEADLINE: 'FILING',
  DISCOVERY_RESPONSE_DEADLINE: 'DISCOVERY',
  APPEAL_DEADLINE: 'COURT',
  EXPERT_DISCLOSURE_DEADLINE: 'EXPERT',
}

const CRITICAL_CATEGORIES: ReadonlySet<InScopeCategory> = new Set([
  'STATUTE_OF_LIMITATIONS',
  'APPEAL_DEADLINE',
  'SERVICE_DEADLINE',
])

const HUMANIZED_CATEGORY: Record<InScopeCategory, string> = {
  STATUTE_OF_LIMITATIONS: 'Statute of Limitations',
  RESPONSIVE_PLEADING_DEADLINE: 'Responsive Pleading',
  SERVICE_DEADLINE: 'Service of Process',
  DISCOVERY_RESPONSE_DEADLINE: 'Discovery Response',
  APPEAL_DEADLINE: 'Appeal',
  EXPERT_DISCLOSURE_DEADLINE: 'Expert Disclosure',
}

function isInScope(category: string): category is InScopeCategory {
  return (IN_SCOPE_CATEGORIES as ReadonlyArray<string>).includes(category)
}

function jurisdictionMatches(rule: CourtRuleRow, jurisdiction: string): boolean {
  const arr = rule.jurisdictions
  if (!arr || arr.length === 0) return false  // skip rows with no jurisdiction tags
  return arr.includes(jurisdiction)
}

function docTypeMatches(rule: CourtRuleRow, docClass: string | null): boolean {
  const dt = (rule.documentType ?? '').trim()
  if (dt === '') return true  // universal
  if (!docClass) return true  // case-level triggers don't filter on docClass
  // Practical match: case-insensitive equality or substring containment
  // either way (rule.documentType could be coarser or finer than ocrClass).
  const a = dt.toLowerCase()
  const b = docClass.toLowerCase()
  return a === b || a.includes(b) || b.includes(a)
}

function eventTypeMatches(rule: ParsedStructuredRule, canonical: CanonicalTriggerType): boolean {
  const aliases = ALIAS_LOOKUP.get(canonical)
  if (!aliases) return false
  const et = rule.trigger?.eventType
  if (typeof et !== 'string') return false
  return aliases.has(et)
}

/**
 * Subtype gate. Three branches:
 *   - rule has no eventSubtype constraint → MATCH (backwards-compat for
 *     the ~1.2% of in-scope rules with null/empty subtype, e.g. § 8.01-243(A)).
 *   - rule constrains, trigger.subtype is null → caller must SKIP + log.
 *   - both set → substring lookup via SUBTYPE_ALIASES.
 *
 * Returns:
 *   'match'           — fire the rule
 *   'skip:vague'      — rule constrained, trigger vague (caller logs)
 *   'skip:mismatch'   — rule constrained, trigger specific, no overlap
 */
type SubtypeDecision = 'match' | 'skip:vague' | 'skip:mismatch'

function subtypeMatches(
  ruleSubtype: string | undefined | null,
  triggerSubtype: CanonicalSubtype | null | undefined,
): SubtypeDecision {
  const ruleSub = (ruleSubtype ?? '').trim()
  if (ruleSub === '') return 'match'
  if (!triggerSubtype) return 'skip:vague'
  const patterns = SUBTYPE_LOOKUP.get(triggerSubtype) ?? []
  if (patterns.length === 0) return 'skip:mismatch'
  const hay = ruleSub.toLowerCase()
  return patterns.some((p) => hay.includes(p.toLowerCase())) ? 'match' : 'skip:mismatch'
}

function applyTimeSpec(triggerIso: string, ts: ParsedTimeSpec): { date: Date; approximation: string | null } | null {
  const base = new Date(triggerIso)
  if (Number.isNaN(base.getTime())) return null
  const sign = ts.direction === 'before' ? -1 : 1
  const amt = sign * (Number(ts.amount) || 0)

  // All math in UTC. Trigger dates are ISO calendar dates (no clock time);
  // running setDate/setMonth/setFullYear in local time drifts across
  // local-midnight on machines west of UTC (off-by-one).
  let approximation: string | null = null
  const result = new Date(base)
  switch (ts.unit) {
    case 'calendar_days':
      result.setUTCDate(result.getUTCDate() + amt)
      break
    case 'court_days':
      // v1: treat as calendar_days; rounding=next_court_day not enforced.
      result.setUTCDate(result.getUTCDate() + amt)
      approximation = 'court_days approximated as calendar_days (v1)'
      break
    case 'months':
      result.setUTCMonth(result.getUTCMonth() + amt)
      break
    case 'years':
      result.setUTCFullYear(result.getUTCFullYear() + amt)
      break
    default:
      return null
  }
  return { date: result, approximation }
}

export interface SkipInfo {
  reason: 'manual_trigger' | 'vague_subtype'
  ruleId: string
  ruleCategory: string
  ruleNumber: string | null
  ruleSubtype?: string | null
  triggerType?: CanonicalTriggerType
  text?: string
}

export interface ApplyRulesOptions {
  /** Called when a rule is skipped for a reason worth surfacing (the source logged these). */
  onSkip?: (info: SkipInfo) => void
}

export function applyRules(
  triggers: ReadonlyArray<RuleEngineTrigger>,
  caseJurisdiction: string,
  docClass: string | null,
  rules: ReadonlyArray<CourtRuleRow>,
  opts: ApplyRulesOptions = {},
): DerivedDeadline[] {
  if (!caseJurisdiction || triggers.length === 0 || rules.length === 0) return []

  const out: DerivedDeadline[] = []
  for (const trigger of triggers) {
    for (const rule of rules) {
      if (!isInScope(rule.ruleCategory)) continue
      if (!jurisdictionMatches(rule, caseJurisdiction)) continue
      if (!docTypeMatches(rule, docClass)) continue

      const sr = (rule.structuredRule || {}) as ParsedStructuredRule
      const kind = sr.trigger?.kind
      if (kind !== 'event') {
        if (kind === 'manual') {
          // Report + skip: callers can surface these as manual entries.
          opts.onSkip?.({
            reason: 'manual_trigger',
            ruleId: rule.id,
            ruleCategory: rule.ruleCategory,
            ruleNumber: rule.ruleNumber,
            text: (rule.ruleText || '').slice(0, 140),
          })
        }
        continue
      }

      if (!eventTypeMatches(sr, trigger.eventType)) continue

      const subDecision = subtypeMatches(sr.trigger?.eventSubtype, trigger.eventSubtype ?? null)
      if (subDecision !== 'match') {
        if (subDecision === 'skip:vague') {
          opts.onSkip?.({
            reason: 'vague_subtype',
            ruleId: rule.id,
            ruleCategory: rule.ruleCategory,
            ruleNumber: rule.ruleNumber,
            ruleSubtype: sr.trigger?.eventSubtype ?? null,
            triggerType: trigger.eventType,
          })
        }
        continue
      }

      const ts = sr.timeSpec
      if (!ts || typeof ts.amount !== 'number' || !ts.unit || !ts.direction) continue

      const computed = applyTimeSpec(trigger.date, ts)
      if (!computed) continue

      const ruleCat = rule.ruleCategory as InScopeCategory
      const citation = rule.ruleNumber || rule.courtCode
      out.push({
        ruleId: rule.id,
        name: `${HUMANIZED_CATEGORY[ruleCat]} — ${citation}`,
        dueDate: computed.date,
        category: RULE_CATEGORY_TO_DEADLINE_TYPE[ruleCat],
        isCritical: CRITICAL_CATEGORIES.has(ruleCat),
        citation,
        ruleCategory: ruleCat,
        triggerType: trigger.eventType,
        triggerDate: trigger.date,
        triggerSourceDocId: trigger.source === 'file' ? (trigger.sourceDocId ?? null) : null,
        approximationNote: computed.approximation,
      })
    }
  }
  return out
}

/**
 * Case-level triggers the source app synthesized for every PI matter
 * (from its deadline-extraction job): the latest injury event, the
 * complaint filing date and the complaint service date.
 */
export const PI_CASE_TRIGGER_DEFAULTS = [
  { field: 'injuryDate', eventType: 'injury', eventSubtype: null },
  { field: 'dateFiled', eventType: 'filed', eventSubtype: 'complaint' },
  { field: 'dateServed', eventType: 'served', eventSubtype: 'complaint' },
] as const satisfies ReadonlyArray<{ field: string; eventType: CanonicalTriggerType; eventSubtype: CanonicalSubtype | null }>
