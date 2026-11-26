import type { Rule } from "../schema/rule.js";

/**
 * Minimal case projection used by the applicability filter. Callers adapt
 * their own case records to this shape before calling in.
 */
export interface CaseContext {
  /**
   * Most-specific jurisdiction the case is in. Examples:
   *   'VA'
   *   'VA-Fairfax-Cir-19'
   *   'US-EDVA-Alexandria'
   * The filter expands this string into its parent chain (see
   * `expandJurisdiction`) and matches a rule if any element of that
   * chain is present in the rule's `jurisdictions` list.
   */
  jurisdiction: string;
  /** Document-type slug, e.g., 'complaint', 'motion_for_summary_judgment'. */
  documentType: string;
  /** 'pre_lit' | 'lit' | 'post_lit' (or any string the caller uses). */
  phase: string;
  /** "Now" — used to evaluate effective windows deterministically. */
  asOfDate: Date;
}

/**
 * Expand a jurisdiction slug into itself plus its ancestor chain. The
 * convention is hyphen-segmented from broadest to narrowest, so we walk
 * from the right, dropping segments.
 *
 *   expandJurisdiction('VA-Fairfax-Cir-19')
 *   // → ['VA-Fairfax-Cir-19', 'VA-Fairfax-Cir', 'VA-Fairfax', 'VA']
 */
export function expandJurisdiction(j: string): string[] {
  const parts = j.split("-");
  const out: string[] = [];
  for (let i = parts.length; i >= 1; i--) {
    out.push(parts.slice(0, i).join("-"));
  }
  return out;
}

function inWindow(
  rule: Pick<Rule, "effectiveFrom" | "effectiveUntil">,
  asOf: Date,
): boolean {
  if (rule.effectiveFrom && asOf < rule.effectiveFrom) return false;
  if (rule.effectiveUntil && asOf >= rule.effectiveUntil) return false;
  return true;
}

/**
 * Filter a rule library down to the rules that apply to a given case
 * context (jurisdiction × document type × phase × date).
 *
 * Matching rules:
 *   - The rule's `jurisdictions` list overlaps with the case's expanded
 *     jurisdiction chain.
 *   - `appliesToDocuments` is empty OR contains the case document type.
 *   - `phase` is empty OR contains the case phase.
 *   - `asOfDate` falls within the rule's effective window.
 *
 * Rules' `conditions` field is NOT evaluated here — the coarse filter
 * cannot resolve fact paths. Conditions are surfaced to callers as part
 * of the rule object for downstream fact-aware checks.
 *
 * @example
 *   const applicable = filterApplicableRules(library, {
 *     jurisdiction: 'VA-Fairfax-Cir-19',
 *     documentType: 'complaint',
 *     phase: 'pre_lit',
 *     asOfDate: new Date('2026-04-27T00:00:00Z'),
 *   });
 */
export function filterApplicableRules(
  ruleLibrary: Rule[],
  caseContext: CaseContext,
): Rule[] {
  const chain = new Set(expandJurisdiction(caseContext.jurisdiction));
  return ruleLibrary.filter((r) => {
    if (!r.jurisdictions.some((j) => chain.has(j))) return false;
    if (
      r.appliesToDocuments.length > 0 &&
      !r.appliesToDocuments.includes(caseContext.documentType)
    ) {
      return false;
    }
    if (r.phase.length > 0 && !r.phase.includes(caseContext.phase)) return false;
    if (!inWindow(r, caseContext.asOfDate)) return false;
    return true;
  });
}
