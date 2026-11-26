import type { Rule } from "../../src/schema/rule.js";

/**
 * TEST FIXTURE ONLY — not legal data and not exported by the package.
 * Ported unchanged from the source package's fixtures. The calculator's
 * rules live in src/rules/. The Fairfax local-rule page-limit entry below
 * and the negligence-elements citation (which differs from the seed's)
 * are unverified.
 *
 * Hand-written sample of canonical VA rules used by the test suite.
 *
 * These are real rules with real citations. They are NOT a substitute
 * for a populated rule library — they exist to give the evaluator a
 * realistic shape to chew on. Five rules covering five different
 * structuredRule shapes:
 *
 *   1. SOL                — DeadlineStructured / 'years'
 *   2. responsive pleading — DeadlineStructured / 'calendar_days'
 *   3. negligence elements — PleadingStructured
 *   4. circuit court venue — JurisdictionalStructured
 *   5. complaint page count — FormattingStructured
 */
export const vaRulesSample: Rule[] = [
  // 1. ── Statute of limitations: VA personal-injury, 2 years ────────────────
  {
    id: "VA-CODE-8.01-243-A-SOL-PI",
    category: "STATUTE_OF_LIMITATIONS",
    citation: "Va. Code § 8.01-243(A)",
    jurisdictions: ["VA"],
    appliesToDocuments: ["complaint"],
    phase: ["pre_lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "Action for personal injury must be brought within two years after the cause of action accrues.",
    structuredRule: {
      category: "STATUTE_OF_LIMITATIONS",
      trigger: { kind: "event", eventType: "injury" },
      timeSpec: {
        amount: 2,
        unit: "years",
        direction: "after",
        rounding: "none",
      },
      extensions: [
        "Tolled while plaintiff is a minor (Va. Code § 8.01-229(A)(1)).",
        "Tolled during incapacity (Va. Code § 8.01-229(A)(2)).",
      ],
    },
    sourceUrl: "https://law.lis.virginia.gov/vacode/title8.01/chapter4/section8.01-243/",
    conditions: [],
    interpretingCases: [],
  },

  // 2. ── Responsive pleading: 21 calendar days after service of complaint ───
  {
    id: "VA-RULE-3.8-RESPONSIVE-PLEADING",
    category: "RESPONSIVE_PLEADING_DEADLINE",
    citation: "Va. Sup. Ct. R. 3:8",
    jurisdictions: ["VA"],
    appliesToDocuments: ["answer", "demurrer"],
    phase: ["lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "A defendant shall file pleadings in response within twenty-one days after service of the summons and complaint upon that defendant.",
    structuredRule: {
      category: "RESPONSIVE_PLEADING_DEADLINE",
      trigger: {
        kind: "event",
        eventType: "service",
        eventSubtype: "complaint",
      },
      timeSpec: {
        amount: 21,
        unit: "calendar_days",
        direction: "after",
        rounding: "next_court_day",
      },
      extensions: [],
    },
    sourceUrl: "https://www.vacourts.gov/courts/scv/rulesofcourt.pdf",
    conditions: [],
    interpretingCases: [],
  },

  // 3. ── Negligence elements (pleading requirement) ────────────────────────
  {
    id: "VA-NEGLIGENCE-ELEMENTS",
    category: "ELEMENT_REQUIREMENT",
    citation: "Atrium Unit Owners Ass'n v. King, 266 Va. 288 (2003)",
    jurisdictions: ["VA"],
    appliesToDocuments: ["complaint"],
    phase: ["pre_lit", "lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "A complaint sounding in negligence must allege the four classic elements: a legal duty, breach of that duty, proximate causation, and damages.",
    structuredRule: {
      category: "ELEMENT_REQUIREMENT",
      requiredElements: ["duty", "breach", "causation", "damages"],
      elementDescriptions: {
        duty: "A legal duty owed by the defendant to the plaintiff.",
        breach: "Defendant's failure to conform to the standard of care.",
        causation:
          "A reasonably close causal connection between the conduct and the resulting injury (proximate cause).",
        damages: "Actual loss or damage to the plaintiff.",
      },
    },
    sourceUrl:
      "https://law.justia.com/cases/virginia/supreme-court/2003/1023045.html",
    conditions: [],
    interpretingCases: ["Atrium Unit Owners Ass'n v. King, 266 Va. 288 (2003)"],
  },

  // 4. ── Circuit-court venue (jurisdictional) ──────────────────────────────
  {
    id: "VA-CODE-8.01-262-VENUE",
    category: "VENUE_RULE",
    citation: "Va. Code § 8.01-262",
    jurisdictions: ["VA"],
    appliesToDocuments: ["complaint"],
    phase: ["pre_lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "Permissible forums for a civil action: county/city of defendant's residence, where the cause of action arose, where defendant regularly conducts substantial business, or any other forum the statute enumerates.",
    structuredRule: {
      category: "VENUE_RULE",
      jurisdictionalBasis:
        "Permissible forum under Va. Code § 8.01-262 (preferred venue).",
      requirements: [
        "County or city wherein any of the defendants resides at the time of the commencement of the action.",
        "County or city wherein any of the defendants regularly conducts affairs or business activity.",
        "County or city wherein the cause of action, or any part thereof, arose.",
      ],
    },
    sourceUrl:
      "https://law.lis.virginia.gov/vacode/title8.01/chapter5/section8.01-262/",
    conditions: [],
    interpretingCases: [],
  },

  // 5. ── Page limit on a circuit-court complaint (formatting) ──────────────
  {
    id: "VA-FAIRFAX-CIR-19-COMPLAINT-PAGES",
    category: "PAGE_LIMITS",
    citation: "Fairfax Cir. Ct. Local R. 4(a)",
    jurisdictions: ["VA-Fairfax-Cir-19"],
    appliesToDocuments: ["complaint"],
    phase: ["pre_lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "Complaints filed in the Fairfax Circuit Court should not exceed twenty-five (25) pages absent leave of court.",
    structuredRule: {
      category: "PAGE_LIMITS",
      maxPages: 25,
      unit: "pages",
      requiresLeaveAbove: true,
    },
    sourceUrl: "https://www.fairfaxcounty.gov/circuit/local-rules",
    conditions: [],
    interpretingCases: [],
  },
];
