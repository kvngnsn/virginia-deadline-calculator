/**
 * Unit tests for the legacy ruleEngine matcher (src/compat/rule-engine.ts).
 * Ported from the source app's node:assert script to vitest; assertions
 * unchanged. Fixture rule rows are synthetic test data, not legal data —
 * e.g. the 30-day "Rule 4:9(b)" row below does not match the 21-day period
 * in the seed and the official text.
 */

import assert from 'node:assert/strict'
import { it, expect } from 'vitest'
import { applyRules, PI_CASE_TRIGGER_DEFAULTS, type CourtRuleRow, type RuleEngineTrigger, type SkipInfo } from '../src/compat/rule-engine.js'


// ── Fixtures ─────────────────────────────────────────────────────────────

function rule(overrides: Partial<CourtRuleRow> & {
  ruleCategory: string
  jurisdictions: string[]
  trigger?: any
  timeSpec?: any
}): CourtRuleRow {
  const { trigger, timeSpec, ...rest } = overrides
  return {
    id: rest.id ?? 'rule-' + Math.random().toString(36).slice(2, 8),
    courtCode: rest.courtCode ?? 'VA',
    ruleCategory: rest.ruleCategory,
    documentType: rest.documentType ?? '',
    jurisdictions: rest.jurisdictions,
    ruleNumber: rest.ruleNumber ?? null,
    ruleText: rest.ruleText ?? '',
    structuredRule: { trigger, timeSpec, category: rest.ruleCategory },
  }
}

// ─────────────────────────────────────────────────────────────────────────
// eventType matching — accrual superalias is GONE. Each bucket distinct.
// ─────────────────────────────────────────────────────────────────────────

it("VA SOL: trigger='injury' (subtype null) + 2-year rule with rule.eventType='injury' (subtype null) → DOL + 2 years", () => {
  const triggers: RuleEngineTrigger[] = [
    { eventType: 'injury', date: '2024-05-22', source: 'case', sourceDocId: null, eventSubtype: null },
  ]
  const rules: CourtRuleRow[] = [
    rule({
      id: 'va-sol-pi',
      ruleCategory: 'STATUTE_OF_LIMITATIONS',
      jurisdictions: ['VA'],
      ruleNumber: 'Va. Code § 8.01-243(A)',
      trigger: { kind: 'event', eventType: 'injury' },
      timeSpec: { unit: 'years', amount: 2, direction: 'after' },
    }),
  ]
  const out = applyRules(triggers, 'VA', null, rules)
  assert.equal(out.length, 1)
  assert.equal(out[0].dueDate.toISOString().slice(0, 10), '2026-05-22')
  assert.equal(out[0].triggerType, 'injury')
})

it("'injury' trigger does NOT match 'accrual'-eventType rules (no superalias)", () => {
  const triggers: RuleEngineTrigger[] = [
    { eventType: 'injury', date: '2024-05-22', source: 'case', sourceDocId: null, eventSubtype: null },
  ]
  const rules: CourtRuleRow[] = [
    // VA insurance SOL — was wrongly firing under prior superalias.
    rule({
      id: 'va-sol-insurance',
      ruleCategory: 'STATUTE_OF_LIMITATIONS',
      jurisdictions: ['VA'],
      ruleNumber: 'Va. Code § 38.2-3316',
      trigger: { kind: 'event', eventType: 'accrual', eventSubtype: 'cause of action accrues under individual life insurance policy' },
      timeSpec: { unit: 'years', amount: 1, direction: 'within' },
    }),
    // VA wrongful death — was wrongly firing under 'death' aliasing into 'accrual'.
    rule({
      id: 'va-sol-wrongful-death',
      ruleCategory: 'STATUTE_OF_LIMITATIONS',
      jurisdictions: ['VA'],
      ruleNumber: 'Va. Code § 8.01-244(B)',
      trigger: { kind: 'event', eventType: 'death' },
      timeSpec: { unit: 'years', amount: 2, direction: 'after' },
    }),
    // Defamation — accrual+subtype.
    rule({
      id: 'va-sol-defamation',
      ruleCategory: 'STATUTE_OF_LIMITATIONS',
      jurisdictions: ['VA'],
      ruleNumber: 'Va. Code § 8.01-247.1',
      trigger: { kind: 'event', eventType: 'accrual', eventSubtype: 'defamation_cause_of_action' },
      timeSpec: { unit: 'years', amount: 1, direction: 'after' },
    }),
  ]
  const out = applyRules(triggers, 'VA', null, rules)
  assert.equal(out.length, 0, 'injury trigger must not fire across accrual/death/etc rules')
})

it("VA RPD: trigger='served'+'complaint' → matches Va. Sup. Ct. R. 3:8 (eventType='service', subtype='complaint')", () => {
  const triggers: RuleEngineTrigger[] = [
    { eventType: 'served', date: '2025-01-10', source: 'case', sourceDocId: null, eventSubtype: 'complaint' },
  ]
  const rules: CourtRuleRow[] = [
    rule({
      id: 'va-rpd-3-8',
      ruleCategory: 'RESPONSIVE_PLEADING_DEADLINE',
      jurisdictions: ['VA'],
      ruleNumber: 'Va. Sup. Ct. R. 3:8',
      trigger: { kind: 'event', eventType: 'service', eventSubtype: 'complaint' },
      timeSpec: { unit: 'calendar_days', amount: 21, direction: 'within' },
    }),
  ]
  const out = applyRules(triggers, 'VA', null, rules)
  assert.equal(out.length, 1)
  assert.equal(out[0].dueDate.toISOString().slice(0, 10), '2025-01-31')
})

// ─────────────────────────────────────────────────────────────────────────
// Subtype gate — the load-bearing fix.
// ─────────────────────────────────────────────────────────────────────────

it("subtype match: 'received'+'rfp' → matches rule with eventSubtype='request for production'", () => {
  const triggers: RuleEngineTrigger[] = [
    { eventType: 'received', date: '2026-04-08', source: 'file', sourceDocId: 'f1', eventSubtype: 'rfp' },
  ]
  const rules: CourtRuleRow[] = [
    rule({
      id: 'va-rfp-30d',
      ruleCategory: 'DISCOVERY_RESPONSE_DEADLINE',
      jurisdictions: ['VA'],
      ruleNumber: 'Va. Sup. Ct. R. 4:9(b)',
      trigger: { kind: 'event', eventType: 'received', eventSubtype: 'request for production' },
      timeSpec: { unit: 'calendar_days', amount: 30, direction: 'within' },
    }),
  ]
  const out = applyRules(triggers, 'VA', null, rules)
  assert.equal(out.length, 1)
  assert.equal(out[0].dueDate.toISOString().slice(0, 10), '2026-05-08')
})

it("subtype mismatch: 'received'+'subpoena' → does NOT match rule with eventSubtype='written request for health records'", () => {
  const triggers: RuleEngineTrigger[] = [
    { eventType: 'received', date: '2026-04-08', source: 'file', sourceDocId: 'f1', eventSubtype: 'subpoena' },
  ]
  const rules: CourtRuleRow[] = [
    rule({
      id: 'va-413b',
      ruleCategory: 'DISCOVERY_RESPONSE_DEADLINE',
      jurisdictions: ['VA'],
      ruleNumber: 'Va. Code § 8.01-413(B)',
      trigger: { kind: 'event', eventType: 'received', eventSubtype: 'written request for health records' },
      timeSpec: { unit: 'calendar_days', amount: 30, direction: 'within' },
    }),
  ]
  const out = applyRules(triggers, 'VA', null, rules)
  assert.equal(out.length, 0)
})

it("subtype-null trigger against subtype-CONSTRAINED rule → SKIP (the fanout fix)", () => {
  const triggers: RuleEngineTrigger[] = [
    { eventType: 'received', date: '2026-04-08', source: 'file', sourceDocId: 'f1', eventSubtype: null },
  ]
  const rules: CourtRuleRow[] = [
    rule({
      id: 'va-413b',
      ruleCategory: 'DISCOVERY_RESPONSE_DEADLINE',
      jurisdictions: ['VA'],
      ruleNumber: 'Va. Code § 8.01-413(B)',
      trigger: { kind: 'event', eventType: 'received', eventSubtype: 'written request for health records' },
      timeSpec: { unit: 'calendar_days', amount: 30, direction: 'within' },
    }),
  ]
  const out = applyRules(triggers, 'VA', null, rules)
  assert.equal(out.length, 0, 'vague trigger must not fanout across subtype-constrained rules')
})

it("subtype-null trigger against subtype-UNCONSTRAINED rule → MATCH (backwards compat)", () => {
  // ~1.2% of in-scope rules have null/empty eventSubtype (e.g. § 8.01-243(A)).
  // Those keep firing on subtype-null triggers.
  const triggers: RuleEngineTrigger[] = [
    { eventType: 'injury', date: '2024-05-22', source: 'case', sourceDocId: null, eventSubtype: null },
  ]
  const rules: CourtRuleRow[] = [
    rule({
      id: 'va-sol-pi',
      ruleCategory: 'STATUTE_OF_LIMITATIONS',
      jurisdictions: ['VA'],
      ruleNumber: 'Va. Code § 8.01-243(A)',
      trigger: { kind: 'event', eventType: 'injury' },     // <- no subtype on rule
      timeSpec: { unit: 'years', amount: 2, direction: 'after' },
    }),
  ]
  const out = applyRules(triggers, 'VA', null, rules)
  assert.equal(out.length, 1)
})

it("strict motion/petition split: 'motion' trigger does NOT match a 'petition'-subtype rule", () => {
  const triggers: RuleEngineTrigger[] = [
    { eventType: 'filed', date: '2025-06-01', source: 'file', sourceDocId: 'f', eventSubtype: 'motion' },
  ]
  const rules: CourtRuleRow[] = [
    rule({
      id: 'va-petition-rule',
      ruleCategory: 'RESPONSIVE_PLEADING_DEADLINE',
      jurisdictions: ['VA'],
      ruleNumber: 'Va. Code § 38.2-1334.2',
      trigger: { kind: 'event', eventType: 'filed', eventSubtype: 'petition for liquidation, conservation, or rehabilitation' },
      timeSpec: { unit: 'years', amount: 1, direction: 'before' },
    }),
  ]
  const out = applyRules(triggers, 'VA', null, rules)
  assert.equal(out.length, 0, 'motion subtype must not match petition-shape rule')
})

it("'discovery' umbrella: matches any of interrog / request_for_admission / request_for_production rules", () => {
  const triggers: RuleEngineTrigger[] = [
    { eventType: 'served', date: '2025-01-10', source: 'file', sourceDocId: 'f', eventSubtype: 'discovery' },
  ]
  const rules: CourtRuleRow[] = [
    rule({
      id: 'va-rogs',
      ruleCategory: 'DISCOVERY_RESPONSE_DEADLINE',
      jurisdictions: ['VA'],
      ruleNumber: 'Va. Sup. Ct. R. 4:8(d)',
      trigger: { kind: 'event', eventType: 'served', eventSubtype: 'interrogatories' },
      timeSpec: { unit: 'calendar_days', amount: 21, direction: 'within' },
    }),
    rule({
      id: 'va-rfp',
      ruleCategory: 'DISCOVERY_RESPONSE_DEADLINE',
      jurisdictions: ['VA'],
      ruleNumber: 'Va. Sup. Ct. R. 4:9(b)',
      trigger: { kind: 'event', eventType: 'served', eventSubtype: 'request_for_production' },
      timeSpec: { unit: 'calendar_days', amount: 21, direction: 'within' },
    }),
  ]
  const out = applyRules(triggers, 'VA', null, rules)
  assert.equal(out.length, 2)
})

// ─────────────────────────────────────────────────────────────────────────
// Pre-existing safety nets — manual-skip, multi-rule fanout, no-match.
// ─────────────────────────────────────────────────────────────────────────

it("manual-kind trigger → silently skipped, no crash, no row", () => {
  const triggers: RuleEngineTrigger[] = [
    { eventType: 'injury', date: '2024-05-22', source: 'case', sourceDocId: null, eventSubtype: null },
  ]
  const rules: CourtRuleRow[] = [
    rule({
      id: 'va-sol-manual',
      ruleCategory: 'STATUTE_OF_LIMITATIONS',
      jurisdictions: ['VA'],
      ruleNumber: 'Va. Code § 8.01-243.2',
      trigger: { kind: 'manual', description: 'later-of administrative exhaustion' },
      timeSpec: { unit: 'years', amount: 1, direction: 'after' },
    }),
  ]
  const out = applyRules(triggers, 'VA', null, rules)
  assert.equal(out.length, 0)
})

it("multiple matching SOL rules → all emitted (per-rule rows)", () => {
  // Both rules in the 'injury' bucket; one constrained by subtype, one not.
  // Trigger has subtype='subpoena' so unconstrained rule fires; constrained
  // rule's subtype is 'subpoena' so it also fires.
  const triggers: RuleEngineTrigger[] = [
    { eventType: 'served', date: '2025-01-10', source: 'file', sourceDocId: 'f', eventSubtype: 'subpoena' },
  ]
  const rules: CourtRuleRow[] = [
    rule({
      id: 'va-rule-A',
      ruleCategory: 'SERVICE_DEADLINE',
      jurisdictions: ['VA'],
      ruleNumber: 'Va. Rule A',
      trigger: { kind: 'event', eventType: 'served' },     // unconstrained
      timeSpec: { unit: 'calendar_days', amount: 30, direction: 'after' },
    }),
    rule({
      id: 'va-rule-B',
      ruleCategory: 'SERVICE_DEADLINE',
      jurisdictions: ['VA'],
      ruleNumber: 'Va. Rule B',
      trigger: { kind: 'event', eventType: 'served', eventSubtype: 'subpoena' },
      timeSpec: { unit: 'calendar_days', amount: 60, direction: 'after' },
    }),
  ]
  const out = applyRules(triggers, 'VA', null, rules)
  assert.equal(out.length, 2)
  const citations = out.map((d) => d.citation).sort()
  assert.deepEqual(citations, ['Va. Rule A', 'Va. Rule B'])
})

it("no matching rules → empty array", () => {
  const triggers: RuleEngineTrigger[] = [
    { eventType: 'denied', date: '2025-06-01', source: 'file', sourceDocId: 'f', eventSubtype: null },
  ]
  const rules: CourtRuleRow[] = [
    rule({
      ruleCategory: 'APPEAL_DEADLINE',
      jurisdictions: ['MD'],   // wrong jurisdiction
      ruleNumber: 'MD-1',
      trigger: { kind: 'event', eventType: 'denied' },
      timeSpec: { unit: 'calendar_days', amount: 30, direction: 'after' },
    }),
    rule({
      ruleCategory: 'NOTICE_OF_CLAIM_REQUIREMENT',  // out of scope
      jurisdictions: ['VA'],
      ruleNumber: 'VA-NOC',
      trigger: { kind: 'event', eventType: 'denied' },
      timeSpec: { unit: 'calendar_days', amount: 30, direction: 'after' },
    }),
    rule({
      ruleCategory: 'APPEAL_DEADLINE',
      jurisdictions: ['VA'],
      ruleNumber: 'VA-2',
      trigger: { kind: 'event', eventType: 'recorded' },  // wrong eventType
      timeSpec: { unit: 'calendar_days', amount: 30, direction: 'after' },
    }),
    rule({
      ruleCategory: 'APPEAL_DEADLINE',
      jurisdictions: [],   // empty jurisdictions
      ruleNumber: 'UNTAGGED',
      trigger: { kind: 'event', eventType: 'denied' },
      timeSpec: { unit: 'calendar_days', amount: 30, direction: 'after' },
    }),
  ]
  const out = applyRules(triggers, 'VA', null, rules)
  assert.equal(out.length, 0)
})

it("direction='before' subtracts from the trigger date", () => {
  const triggers: RuleEngineTrigger[] = [
    { eventType: 'served', date: '2026-06-01', source: 'file', sourceDocId: 'f', eventSubtype: null },
  ]
  const rules: CourtRuleRow[] = [
    rule({
      id: 'va-svc-before',
      ruleCategory: 'SERVICE_DEADLINE',
      jurisdictions: ['VA'],
      ruleNumber: 'Va. Code § 8.01-105',
      trigger: { kind: 'event', eventType: 'service' },     // unconstrained
      timeSpec: { unit: 'calendar_days', amount: 15, direction: 'before' },
    }),
  ]
  const out = applyRules(triggers, 'VA', null, rules)
  assert.equal(out.length, 1)
  assert.equal(out[0].dueDate.toISOString().slice(0, 10), '2026-05-17')
})

it("court_days unit approximated as calendar_days, with a note", () => {
  const triggers: RuleEngineTrigger[] = [
    { eventType: 'received', date: '2025-03-01', source: 'case', sourceDocId: null, eventSubtype: 'subpoena' },
  ]
  const rules: CourtRuleRow[] = [
    rule({
      id: 'va-court-days',
      ruleCategory: 'DISCOVERY_RESPONSE_DEADLINE',
      jurisdictions: ['VA'],
      ruleNumber: 'CtDays-1',
      trigger: { kind: 'event', eventType: 'received', eventSubtype: 'subpoena duces tecum' },
      timeSpec: { unit: 'court_days', amount: 10, direction: 'after' },
    }),
  ]
  const out = applyRules(triggers, 'VA', null, rules)
  assert.equal(out.length, 1)
  assert.equal(out[0].dueDate.toISOString().slice(0, 10), '2025-03-11')
  assert.match(out[0].approximationNote || '', /court_days approximated/)
})

// ── Port additions ────────────────────────────────────────────────────────

it("onSkip reports manual-kind and vague-subtype skips (the source logged these)", () => {
  const skips: SkipInfo[] = []
  const rules: CourtRuleRow[] = [
    rule({ id: 'manual', ruleCategory: 'STATUTE_OF_LIMITATIONS', jurisdictions: ['VA'], trigger: { kind: 'manual', description: 'x' }, timeSpec: { unit: 'years', amount: 1, direction: 'after' } }),
    rule({ id: 'constrained', ruleCategory: 'DISCOVERY_RESPONSE_DEADLINE', jurisdictions: ['VA'], trigger: { kind: 'event', eventType: 'received', eventSubtype: 'subpoena' }, timeSpec: { unit: 'calendar_days', amount: 14, direction: 'after' } }),
  ]
  const triggers: RuleEngineTrigger[] = [
    { eventType: 'received', date: '2026-04-08', source: 'file', sourceDocId: 'f1', eventSubtype: null },
  ]
  applyRules(triggers, 'VA', null, rules, { onSkip: (s) => skips.push(s) })
  expect(skips.map((s) => [s.reason, s.ruleId])).toEqual([
    ['manual_trigger', 'manual'],
    ['vague_subtype', 'constrained'],
  ])
})

it("legacy engine does not roll weekend dates (source behavior, unlike calculateDeadlines)", () => {
  // 2026-04-18 + 21 days = Saturday 2026-05-09; the legacy engine leaves it there.
  const out = applyRules(
    [{ eventType: 'served', date: '2026-04-18', source: 'case', sourceDocId: null, eventSubtype: 'complaint' }],
    'VA', null,
    [rule({ id: 'rpd', ruleCategory: 'RESPONSIVE_PLEADING_DEADLINE', jurisdictions: ['VA'], ruleNumber: 'Va. Sup. Ct. R. 3:8', trigger: { kind: 'event', eventType: 'service', eventSubtype: 'complaint' }, timeSpec: { unit: 'calendar_days', amount: 21, direction: 'after', rounding: 'next_court_day' } })],
  )
  expect(out[0].dueDate.toISOString().slice(0, 10)).toBe('2026-05-09')
})

it("PI case-level trigger defaults match the source job", () => {
  expect(PI_CASE_TRIGGER_DEFAULTS.map((d) => `${d.eventType}/${d.eventSubtype}`)).toEqual([
    'injury/null', 'filed/complaint', 'served/complaint',
  ])
})
