/**
 * Hand-curated Virginia core rules — Phase 1 quality bar.
 *
 * Twenty canonical rules covering statute of limitations, responsive
 * pleading deadlines, discovery deadlines, pleading requirements,
 * service of process, venue, subject matter jurisdiction, and the
 * negligence cause-of-action elements. These are the minimum the
 * source app's rule evaluator needed to support a Virginia personal
 * injury matter end-to-end.
 *
 * Ported unchanged from the source snapshot (Nov 2026). No entry carries
 * a verification record; see src/rules/review.ts for the per-rule
 * "verify" notes this port adds.
 *
 * Every rule below is constructed so it parses against the `Rule` Zod
 * schema in ../schema/rule.ts (tests/rules-data.test.ts re-validates).
 *
 * Citation conventions:
 *   - Va. Code § X.Y-Z              -> Code of Virginia (Title 8.01 etc.)
 *   - Va. Sup. Ct. R. N:M           -> Rules of the Supreme Court of Virginia
 *   - Fed. R. Civ. P. N             -> Federal Rules of Civil Procedure
 *
 * Source URLs point to the .gov text of the rule. We don't link to
 * commercial annotated versions.
 */

import type { Rule } from "../schema/rule.js";

export const vaCoreRules: Rule[] = [
  // ─── A. Statutes of Limitations ─────────────────────────────────────────────

  // 1. Personal injury — 2 years
  {
    id: "VA-CODE-8.01-243-A-SOL-PI",
    category: "STATUTE_OF_LIMITATIONS",
    citation: "Va. Code § 8.01-243(A)",
    jurisdictions: ["VA"],
    appliesToDocuments: ["complaint"],
    phase: ["pre_lit", "lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "Every action for personal injuries, whatever the theory of recovery, must be brought within two years after the cause of action accrues.",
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
        "Tolled while the plaintiff is a minor — Va. Code § 8.01-229(A)(1).",
        "Tolled during incapacity — Va. Code § 8.01-229(A)(2).",
        "Continuing-treatment rule may delay accrual in medical contexts.",
      ],
    },
    sourceUrl:
      "https://law.lis.virginia.gov/vacode/title8.01/chapter4/section8.01-243/",
    conditions: [],
    interpretingCases: [
      "Locke v. Johns-Manville Corp., 221 Va. 951 (1981)",
      "St. George v. Pariser, 253 Va. 329 (1997)",
    ],
  },

  // 2. Medical malpractice — 2 years (with continuing-treatment / foreign-object exceptions)
  {
    id: "VA-CODE-8.01-243.1-SOL-MEDMAL",
    category: "STATUTE_OF_LIMITATIONS",
    citation: "Va. Code § 8.01-243.1",
    jurisdictions: ["VA"],
    appliesToDocuments: ["complaint"],
    phase: ["pre_lit", "lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "An action for personal injury or wrongful death against a health care provider must be brought within two years of the act or omission, subject to the foreign-object and fraud-concealment exceptions and the special tolling for minors under eight.",
    structuredRule: {
      category: "STATUTE_OF_LIMITATIONS",
      trigger: { kind: "event", eventType: "injury", eventSubtype: "medical_malpractice" },
      timeSpec: {
        amount: 2,
        unit: "years",
        direction: "after",
        rounding: "none",
      },
      extensions: [
        "Foreign object: 1 year from discovery, but no later than 10 years from the act — Va. Code § 8.01-243.1.",
        "Fraud / concealment: 1 year from discovery, but no later than 10 years from the act.",
        "Minors under eight: action may be brought any time before the minor's tenth birthday — Va. Code § 8.01-243.1.",
      ],
    },
    sourceUrl:
      "https://law.lis.virginia.gov/vacode/title8.01/chapter4/section8.01-243.1/",
    conditions: [],
    interpretingCases: [],
  },

  // 3. Wrongful death — 2 years from date of death (Va. Code § 8.01-244)
  // Note: the original task referenced § 8.01-243.2; that section actually
  // governs tolling during incarceration. The wrongful-death SOL is § 8.01-244.
  // We cite the correct statute and surface this in the seed report.
  {
    id: "VA-CODE-8.01-244-SOL-WRONGFUL-DEATH",
    category: "STATUTE_OF_LIMITATIONS",
    citation: "Va. Code § 8.01-244(B)",
    jurisdictions: ["VA"],
    appliesToDocuments: ["complaint"],
    phase: ["pre_lit", "lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "An action for wrongful death must be brought within two years after the death of the injured person.",
    structuredRule: {
      category: "STATUTE_OF_LIMITATIONS",
      trigger: { kind: "event", eventType: "death" },
      timeSpec: {
        amount: 2,
        unit: "years",
        direction: "after",
        rounding: "none",
      },
      extensions: [
        "If a personal-injury action would have been timely at death, the wrongful-death SOL applies; if SOL had already run, the action is barred — Va. Code § 8.01-244(A).",
        "Nonsuit and refile rules under Va. Code § 8.01-229(E)(3) may extend the deadline.",
      ],
    },
    sourceUrl:
      "https://law.lis.virginia.gov/vacode/title8.01/chapter4/section8.01-244/",
    conditions: [],
    interpretingCases: [],
  },

  // 4. Contract actions — 5 yr (written) / 3 yr (oral)
  {
    id: "VA-CODE-8.01-246-SOL-CONTRACT",
    category: "STATUTE_OF_LIMITATIONS",
    citation: "Va. Code § 8.01-246",
    jurisdictions: ["VA"],
    appliesToDocuments: ["complaint"],
    phase: ["pre_lit", "lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "An action on a written contract must be brought within five years after the cause of action accrues; an action on an oral contract within three years; and contracts under seal within ten years.",
    structuredRule: {
      category: "STATUTE_OF_LIMITATIONS",
      trigger: { kind: "event", eventType: "breach", eventSubtype: "contract" },
      timeSpec: {
        amount: 5,
        unit: "years",
        direction: "after",
        rounding: "none",
      },
      extensions: [
        "Written contract: 5 years (default modeled here).",
        "Oral contract: 3 years — Va. Code § 8.01-246(4).",
        "Contract under seal: 10 years — Va. Code § 8.01-246(1).",
        "UCC sales contract: 4 years — Va. Code § 8.2-725 supersedes for goods.",
      ],
    },
    sourceUrl:
      "https://law.lis.virginia.gov/vacode/title8.01/chapter4/section8.01-246/",
    conditions: [],
    interpretingCases: [],
  },

  // 5. Tolling for minors / incapacity (Va. Code § 8.01-229(A))
  // Modeled with a 'manual' trigger because the actual deadline is computed
  // by adding the disability period to whichever underlying SOL applies; the
  // evaluator surfaces this as "needs human entry" rather than computing it.
  {
    id: "VA-CODE-8.01-229-A-TOLLING-MINORS",
    category: "STATUTE_OF_LIMITATIONS",
    citation: "Va. Code § 8.01-229(A)",
    jurisdictions: ["VA"],
    appliesToDocuments: ["complaint"],
    phase: ["pre_lit", "lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "If, at the time the cause of action accrues, the person entitled to bring the action is a minor or is incapacitated, the limitation period does not run while the disability continues; the action may be brought within the otherwise-applicable period after the disability is removed.",
    structuredRule: {
      category: "STATUTE_OF_LIMITATIONS",
      trigger: {
        kind: "manual",
        description:
          "Tolling — plaintiff was a minor or under incapacity when the cause of action accrued. Compute the underlying SOL from the date the disability is removed (e.g., 18th birthday or restoration of capacity).",
      },
      timeSpec: {
        amount: 0,
        unit: "years",
        direction: "after",
        rounding: "none",
      },
      extensions: [
        "Minority tolling: clock runs from plaintiff's 18th birthday — Va. Code § 8.01-229(A)(1).",
        "Incapacity tolling: clock runs from the date the disability ends — Va. Code § 8.01-229(A)(2).",
        "Tolling does not apply where another statute bars the action notwithstanding the disability (e.g., medical malpractice has its own minor-tolling rule under § 8.01-243.1).",
      ],
    },
    sourceUrl:
      "https://law.lis.virginia.gov/vacode/title8.01/chapter4/section8.01-229/",
    conditions: [],
    interpretingCases: [],
  },

  // ─── B. Responsive Pleading Deadlines ───────────────────────────────────────

  // 6. Va. Sup. Ct. R. 3:8 — Defendant's answer due 21 days after service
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
      "A defendant shall file pleadings in response within twenty-one days after service of the summons and complaint.",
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
      extensions: [
        "Court may extend on motion for cause shown — Va. Sup. Ct. R. 1:9.",
      ],
    },
    sourceUrl: "https://www.vacourts.gov/courts/scv/rulesofcourt.pdf",
    conditions: [],
    interpretingCases: [],
  },

  // 7. Va. Sup. Ct. R. 3:13 — Reply to counterclaim
  {
    id: "VA-RULE-3.13-COUNTERCLAIM-REPLY",
    category: "RESPONSIVE_PLEADING_DEADLINE",
    citation: "Va. Sup. Ct. R. 3:13",
    jurisdictions: ["VA"],
    appliesToDocuments: ["counterclaim_reply"],
    phase: ["lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "A plaintiff against whom a counterclaim is asserted shall file responsive pleadings to the counterclaim within twenty-one days after service of the counterclaim.",
    structuredRule: {
      category: "RESPONSIVE_PLEADING_DEADLINE",
      trigger: {
        kind: "event",
        eventType: "service",
        eventSubtype: "counterclaim",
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

  // 8. FRCP 12(a) — Federal answer deadline (21 days for non-government defendants)
  {
    id: "US-FRCP-12-A-RESPONSIVE-PLEADING",
    category: "RESPONSIVE_PLEADING_DEADLINE",
    citation: "Fed. R. Civ. P. 12(a)(1)(A)(i)",
    jurisdictions: ["US"],
    appliesToDocuments: ["answer", "motion_to_dismiss"],
    phase: ["lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "Unless another time is specified by rule or statute, a defendant must serve an answer within 21 days after being served with the summons and complaint.",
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
      extensions: [
        "Defendant who has timely waived service: 60 days from the date the request was sent — Fed. R. Civ. P. 12(a)(1)(A)(ii).",
        "United States, its agencies, officers, or employees: 60 days — Fed. R. Civ. P. 12(a)(2)–(3).",
      ],
    },
    sourceUrl:
      "https://www.uscourts.gov/sites/default/files/civil-rules-procedure-dec2024_0.pdf",
    conditions: [],
    interpretingCases: [],
  },

  // ─── C. Discovery Response Deadlines ────────────────────────────────────────

  // 9. Va. Sup. Ct. R. 4:8 — Interrogatory responses (21 days)
  {
    id: "VA-RULE-4.8-INTERROGATORY-RESPONSE",
    category: "DISCOVERY_RESPONSE_DEADLINE",
    citation: "Va. Sup. Ct. R. 4:8(d)",
    jurisdictions: ["VA"],
    appliesToDocuments: ["interrogatory_response"],
    phase: ["lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "A party served with interrogatories shall serve answers and any objections within twenty-one days after service of the interrogatories.",
    structuredRule: {
      category: "DISCOVERY_RESPONSE_DEADLINE",
      trigger: {
        kind: "event",
        eventType: "service",
        eventSubtype: "interrogatories",
      },
      timeSpec: {
        amount: 21,
        unit: "calendar_days",
        direction: "after",
        rounding: "next_court_day",
      },
      extensions: [
        "If interrogatories served with the complaint, defendant has until the later of 21 days after service of the interrogatories or the deadline for responsive pleadings.",
        "Court may extend on motion — Va. Sup. Ct. R. 4:8(d).",
      ],
    },
    sourceUrl: "https://www.vacourts.gov/courts/scv/rulesofcourt.pdf",
    conditions: [],
    interpretingCases: [],
  },

  // 10. Va. Sup. Ct. R. 4:9 — Document requests (21 days)
  {
    id: "VA-RULE-4.9-PRODUCTION-RESPONSE",
    category: "DISCOVERY_RESPONSE_DEADLINE",
    citation: "Va. Sup. Ct. R. 4:9(b)",
    jurisdictions: ["VA"],
    appliesToDocuments: ["document_production_response"],
    phase: ["lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "The party upon whom a request for production is served shall serve a written response within twenty-one days after service of the request.",
    structuredRule: {
      category: "DISCOVERY_RESPONSE_DEADLINE",
      trigger: {
        kind: "event",
        eventType: "service",
        eventSubtype: "request_for_production",
      },
      timeSpec: {
        amount: 21,
        unit: "calendar_days",
        direction: "after",
        rounding: "next_court_day",
      },
      extensions: [
        "If served with the complaint, defendant's response is due on the later of the 21-day clock or the responsive-pleading deadline.",
      ],
    },
    sourceUrl: "https://www.vacourts.gov/courts/scv/rulesofcourt.pdf",
    conditions: [],
    interpretingCases: [],
  },

  // 11. Va. Sup. Ct. R. 4:11 — Requests for admission (21 days)
  {
    id: "VA-RULE-4.11-ADMISSION-RESPONSE",
    category: "DISCOVERY_RESPONSE_DEADLINE",
    citation: "Va. Sup. Ct. R. 4:11(a)",
    jurisdictions: ["VA"],
    appliesToDocuments: ["admission_response"],
    phase: ["lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "A matter is deemed admitted unless the party served with the request serves a written answer or objection within twenty-one days after service of the request.",
    structuredRule: {
      category: "DISCOVERY_RESPONSE_DEADLINE",
      trigger: {
        kind: "event",
        eventType: "service",
        eventSubtype: "request_for_admission",
      },
      timeSpec: {
        amount: 21,
        unit: "calendar_days",
        direction: "after",
        rounding: "next_court_day",
      },
      extensions: [
        "Failure to respond within 21 days operates as a deemed admission — strict; relief requires motion under Va. Sup. Ct. R. 4:11(b).",
      ],
    },
    sourceUrl: "https://www.vacourts.gov/courts/scv/rulesofcourt.pdf",
    conditions: [],
    interpretingCases: [],
  },

  // ─── D. Pleading Requirements ───────────────────────────────────────────────

  // 12. Va. Sup. Ct. R. 1:4 — General pleading rules
  {
    id: "VA-RULE-1.4-GENERAL-PLEADING",
    category: "PLEADING_REQUIREMENT",
    citation: "Va. Sup. Ct. R. 1:4",
    jurisdictions: ["VA"],
    appliesToDocuments: ["complaint", "answer", "demurrer", "motion", "counterclaim_reply"],
    phase: ["lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "Every pleading must contain a caption identifying the court and the parties, a short and plain statement of the claim or defense in numbered paragraphs, a demand for relief where applicable, the signature of counsel (or party pro se) with address, telephone number, and Virginia State Bar number, and a certificate of service if filed after the initial pleading.",
    structuredRule: {
      category: "PLEADING_REQUIREMENT",
      requiredElements: [
        "caption",
        "numbered_paragraphs",
        "short_and_plain_statement",
        "signature_block",
        "counsel_contact_info",
        "vsb_number",
      ],
      elementDescriptions: {
        caption:
          "Court name, parties' names, civil action number (when assigned), and document title — Va. Sup. Ct. R. 1:4(b).",
        numbered_paragraphs:
          "Allegations of fact stated in numbered paragraphs, each containing a single set of circumstances — Va. Sup. Ct. R. 1:4(d).",
        short_and_plain_statement:
          "Statement of the claim or defense, simple, concise, and direct — Va. Sup. Ct. R. 1:4(j).",
        signature_block:
          "Signature of counsel or pro se party at the end of the pleading — Va. Sup. Ct. R. 1:4(c).",
        counsel_contact_info:
          "Counsel's address, telephone number, and email address.",
        vsb_number:
          "Virginia State Bar number of signing counsel — Va. Sup. Ct. R. 1:4(c).",
      },
    },
    sourceUrl: "https://www.vacourts.gov/courts/scv/rulesofcourt.pdf",
    conditions: [],
    interpretingCases: [],
  },

  // 13. Va. Sup. Ct. R. 1:4(d) — Numbered factual paragraphs
  {
    id: "VA-RULE-1.4-D-NUMBERED-PARAGRAPHS",
    category: "PLEADING_REQUIREMENT",
    citation: "Va. Sup. Ct. R. 1:4(d)",
    jurisdictions: ["VA"],
    appliesToDocuments: ["complaint", "answer", "counterclaim", "cross_claim"],
    phase: ["lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "Allegations of fact in any pleading shall be stated in numbered paragraphs, each of which shall be limited as nearly as practicable to a single set of circumstances.",
    structuredRule: {
      category: "PLEADING_REQUIREMENT",
      requiredElements: [
        "numbered_paragraphs",
        "single_set_of_circumstances_per_paragraph",
      ],
      elementDescriptions: {
        numbered_paragraphs:
          "Each factual allegation receives its own numbered paragraph; numbering is consecutive throughout the pleading.",
        single_set_of_circumstances_per_paragraph:
          "Each paragraph confines itself to one transaction, occurrence, or distinct factual proposition.",
      },
    },
    sourceUrl: "https://www.vacourts.gov/courts/scv/rulesofcourt.pdf",
    conditions: [],
    interpretingCases: [],
  },

  // 14. Va. Sup. Ct. R. 3:2 — Complaint requirements
  {
    id: "VA-RULE-3.2-COMPLAINT-REQUIREMENTS",
    category: "PLEADING_REQUIREMENT",
    citation: "Va. Sup. Ct. R. 3:2",
    jurisdictions: ["VA"],
    appliesToDocuments: ["complaint"],
    phase: ["pre_lit", "lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "A civil action in circuit court is commenced by filing a complaint that contains the caption, the names and addresses of the parties so far as known, a statement of the material facts and grounds upon which the plaintiff claims relief, the venue basis, and a demand for the relief sought.",
    structuredRule: {
      category: "PLEADING_REQUIREMENT",
      requiredElements: [
        "caption",
        "party_names_and_addresses",
        "statement_of_material_facts",
        "grounds_for_relief",
        "venue_basis",
        "demand_for_relief",
        "ad_damnum_clause",
      ],
      elementDescriptions: {
        caption: "Court name, parties, civil action number once assigned.",
        party_names_and_addresses:
          "Plaintiff and defendant names and last known addresses where reasonably available.",
        statement_of_material_facts:
          "Facts sufficient to inform the defendant of the true nature of the claim — Va. Sup. Ct. R. 3:2(c)(1).",
        grounds_for_relief:
          "Legal theory or theories supporting the claim (e.g., negligence, breach of contract).",
        venue_basis:
          "Statement of why venue is proper in the chosen forum — Va. Code § 8.01-262.",
        demand_for_relief:
          "Specific relief requested (damages amount, injunctive relief, declaratory judgment, etc.).",
        ad_damnum_clause:
          "Dollar amount of damages sought; serves as a cap unless amended — Va. Sup. Ct. R. 3:25.",
      },
    },
    sourceUrl: "https://www.vacourts.gov/courts/scv/rulesofcourt.pdf",
    conditions: [],
    interpretingCases: [],
  },

  // ─── E. Service of Process ──────────────────────────────────────────────────

  // 15. Va. Code § 8.01-275.1 — Service deadline (12 months from filing)
  {
    id: "VA-CODE-8.01-275.1-SERVICE-DEADLINE",
    category: "SERVICE_DEADLINE",
    citation: "Va. Code § 8.01-275.1",
    jurisdictions: ["VA"],
    appliesToDocuments: ["proof_of_service", "summons"],
    phase: ["lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "Service of process must be effected within twelve months of the commencement of the action against any defendant; failure to do so without due diligence subjects the action to dismissal as to that defendant.",
    structuredRule: {
      category: "SERVICE_DEADLINE",
      trigger: { kind: "event", eventType: "filing", eventSubtype: "complaint" },
      timeSpec: {
        amount: 12,
        unit: "months",
        direction: "after",
        rounding: "next_court_day",
      },
      extensions: [
        "Court may extend or excuse where plaintiff exercised due diligence — Va. Code § 8.01-275.1.",
        "Compliance is measured against each defendant separately.",
      ],
    },
    sourceUrl:
      "https://law.lis.virginia.gov/vacode/title8.01/chapter5/section8.01-275.1/",
    conditions: [],
    interpretingCases: [
      "Gilpin v. Joyce, 257 Va. 579 (1999)",
    ],
  },

  // 16. Va. Code § 8.01-296 — Methods of service on natural persons
  {
    id: "VA-CODE-8.01-296-METHODS-OF-SERVICE",
    category: "JURISDICTIONAL_REQUIREMENT",
    citation: "Va. Code § 8.01-296",
    jurisdictions: ["VA"],
    appliesToDocuments: ["proof_of_service", "summons"],
    phase: ["lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "Personal jurisdiction over a Virginia natural person requires service of process by one of the methods enumerated in Va. Code § 8.01-296: personal service; substituted service at usual place of abode; service by posting after diligent attempts; or alternative service authorized by court order.",
    structuredRule: {
      category: "JURISDICTIONAL_REQUIREMENT",
      jurisdictionalBasis:
        "Personal jurisdiction over a Virginia defendant requires proper service of process under Va. Code § 8.01-296. Defective service deprives the court of personal jurisdiction.",
      requirements: [
        "Personal service: by delivering a copy of the process in person to the party — Va. Code § 8.01-296(1).",
        "Substituted service at usual place of abode: by leaving a copy with a family member at least 16 years old who resides at the same usual place of abode — Va. Code § 8.01-296(2)(a).",
        "Posted service: if no person 16 or older is found, by posting a copy at the front door or other main entrance after diligent attempts — Va. Code § 8.01-296(2)(b).",
        "Alternative service: as ordered by the court for good cause shown.",
      ],
    },
    sourceUrl:
      "https://law.lis.virginia.gov/vacode/title8.01/chapter8/section8.01-296/",
    conditions: [],
    interpretingCases: [],
  },

  // ─── F. Venue ───────────────────────────────────────────────────────────────

  // 17. Va. Code § 8.01-262 — Permissible (preferred) venue
  {
    id: "VA-CODE-8.01-262-VENUE",
    category: "VENUE_RULE",
    citation: "Va. Code § 8.01-262",
    jurisdictions: ["VA"],
    appliesToDocuments: ["complaint"],
    phase: ["pre_lit", "lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "Permissible venue for a civil action in Virginia includes the county or city where any defendant resides; where any defendant regularly conducts substantial business; where the cause of action, or any part thereof, arose; or in any other forum the statute enumerates.",
    structuredRule: {
      category: "VENUE_RULE",
      jurisdictionalBasis:
        "Permissible (preferred) forum under Va. Code § 8.01-262.",
      requirements: [
        "County or city where any defendant resides at the time the action is commenced.",
        "County or city where any defendant regularly conducts affairs or business activity.",
        "County or city where the cause of action, or any part thereof, arose.",
        "Where the property or any portion thereof is located, in actions concerning real property.",
        "Such other forum as enumerated in subsections of § 8.01-262.",
      ],
    },
    sourceUrl:
      "https://law.lis.virginia.gov/vacode/title8.01/chapter5/section8.01-262/",
    conditions: [],
    interpretingCases: [],
  },

  // ─── G. Subject Matter Jurisdiction ─────────────────────────────────────────

  // 18. Va. Code § 17.1-513 — Circuit Court SMJ
  {
    id: "VA-CODE-17.1-513-CIRCUIT-COURT-SMJ",
    category: "SUBJECT_MATTER_JURISDICTION",
    citation: "Va. Code § 17.1-513",
    jurisdictions: ["VA"],
    appliesToDocuments: ["complaint"],
    phase: ["pre_lit", "lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "Circuit Courts of Virginia have original general jurisdiction over civil cases in which the amount in controversy exceeds $4,500 (exclusive of interest and costs); concurrent jurisdiction with the General District Courts up to $50,000 (exclusive of interest, costs, and attorney's fees); and exclusive jurisdiction over actions involving title to land, equity, and probate.",
    structuredRule: {
      category: "SUBJECT_MATTER_JURISDICTION",
      jurisdictionalBasis:
        "Va. Code § 17.1-513 — Circuit Court general original jurisdiction.",
      requirements: [
        "Amount in controversy exceeds $4,500 (exclusive jurisdiction begins).",
        "Concurrent with General District Court between $4,500 and $50,000.",
        "Exclusive jurisdiction over actions involving title to land.",
        "Exclusive jurisdiction over equity proceedings.",
        "Exclusive jurisdiction over probate matters.",
      ],
    },
    sourceUrl:
      "https://law.lis.virginia.gov/vacode/title17.1/chapter5/section17.1-513/",
    conditions: [],
    interpretingCases: [],
  },

  // 19. Va. Code § 16.1-77 — General District Court jurisdictional limit
  {
    id: "VA-CODE-16.1-77-GDC-LIMIT",
    category: "SUBJECT_MATTER_JURISDICTION",
    citation: "Va. Code § 16.1-77",
    jurisdictions: ["VA"],
    appliesToDocuments: ["warrant_in_debt", "civil_warrant"],
    phase: ["pre_lit", "lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "General District Courts have exclusive jurisdiction over civil claims for $4,500 or less and concurrent jurisdiction with the Circuit Court over civil claims up to $50,000 (exclusive of interest, costs, and attorney's fees), with the Small Claims Division capped at $5,000.",
    structuredRule: {
      category: "SUBJECT_MATTER_JURISDICTION",
      jurisdictionalBasis:
        "Va. Code § 16.1-77 — General District Court civil jurisdictional limits.",
      requirements: [
        "Exclusive jurisdiction for civil claims of $4,500 or less.",
        "Concurrent jurisdiction with Circuit Court for civil claims up to $50,000.",
        "Small Claims Division: claims up to $5,000 — Va. Code § 16.1-122.2.",
        "Amount in controversy excludes interest, costs, and attorney's fees.",
      ],
    },
    sourceUrl:
      "https://law.lis.virginia.gov/vacode/title16.1/chapter6/section16.1-77/",
    conditions: [],
    interpretingCases: [],
  },

  // ─── H. Cause-of-Action Elements (negligence — VA PI core) ──────────────────

  // 20. Negligence elements
  {
    id: "VA-NEGLIGENCE-ELEMENTS",
    category: "ELEMENT_REQUIREMENT",
    citation: "Atkinson v. Scheer, 256 Va. 448 (1998)",
    jurisdictions: ["VA"],
    appliesToDocuments: ["complaint"],
    phase: ["pre_lit", "lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description:
      "A complaint sounding in negligence must allege the four classic elements: a legal duty owed by the defendant to the plaintiff, breach of that duty, a reasonably close causal connection between the breach and the resulting injury (proximate cause), and actual damages.",
    structuredRule: {
      category: "ELEMENT_REQUIREMENT",
      requiredElements: ["duty", "breach", "causation", "damages"],
      elementDescriptions: {
        duty: "A legal duty owed by the defendant to the plaintiff under Virginia law.",
        breach:
          "The defendant's failure to conform to the applicable standard of care.",
        causation:
          "A reasonably close causal connection between the defendant's conduct and the resulting injury (proximate cause).",
        damages: "Actual loss or damage suffered by the plaintiff.",
      },
    },
    sourceUrl:
      "https://law.lis.virginia.gov/vacode/title8.01/", // section-level homepage; case URL added in interpretingCases
    conditions: [],
    interpretingCases: [
      "Atkinson v. Scheer, 256 Va. 448, 507 S.E.2d 72 (1998)",
      "Trimyer v. Norfolk Tallow Co., 192 Va. 776, 66 S.E.2d 441 (1951)",
    ],
  },
];
