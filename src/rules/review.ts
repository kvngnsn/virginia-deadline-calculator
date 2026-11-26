/**
 * Review metadata for every deadline rule the calculator runs.
 *
 * The source app kept no verification record for any rule, so every rule
 * here has status "unverified". `verifyNotes` lists concrete problems this
 * port found — mostly places where the curated seed and the official rule
 * text bundled with the source disagree. The calculator shows a "verify"
 * badge on any row with notes. Nothing in the seed was changed to resolve
 * a disagreement; the notes report it instead.
 */

export type RuleProvenance =
  /** Ported unchanged from the source app's curated seed (va-core-rules). */
  | "seed"
  /** Transcribed by this port from official text in the source's bundled rulebook. */
  | "rulebook-text";

export interface RuleReview {
  /** Short plain-English name for lists and calendars. */
  label: string;
  provenance: RuleProvenance;
  status: "unverified";
  /** Specific issues found; non-empty means "verify" badge. */
  verifyNotes: string[];
  /** Keys into RULE_TEXT (src/data/rule-text.ts) with the official text. */
  ruleText: string[];
}

const RULE_1_7 =
  "Rule 1:7 (bundled text) adds one day or three days to periods that run from service of a paper on counsel, depending on how it was served (for example, three days for mail). Not applied here — add it if it applies.";

const UPSO_SCOPE =
  "Transcribed from the Uniform Pretrial Scheduling Order text in the bundled rulebook, not from the source's curated rules. Applies only if the court entered that order (Rule 1:18); a court's own scheduling order controls.";

function seed(label: string, verifyNotes: string[], ruleText: string[] = []): RuleReview {
  return { label, provenance: "seed", status: "unverified", verifyNotes, ruleText };
}

function trial(label: string, extra: string[] = [], ruleText: string[] = ["UPSO"]): RuleReview {
  return {
    label,
    provenance: "rulebook-text",
    status: "unverified",
    verifyNotes: [UPSO_SCOPE, ...extra],
    ruleText,
  };
}

export const RULE_REVIEW: Record<string, RuleReview> = {
  // ── Statutes of limitations (seed) ──────────────────────────────────────
  "VA-CODE-8.01-243-A-SOL-PI": seed("Personal injury statute of limitations (2 years)", []),
  "VA-CODE-8.01-243.1-SOL-MEDMAL": seed(
    "Medical malpractice statute of limitations (2 years)",
    [
      "Only the 2-year base period is computed. The foreign-object, fraud/concealment and minor-under-eight rules listed in the notes are not.",
    ],
  ),
  "VA-CODE-8.01-244-SOL-WRONGFUL-DEATH": seed(
    "Wrongful death statute of limitations (2 years)",
    [
      "The source seed records a citation correction: an earlier draft cited § 8.01-243.2 (tolling during incarceration); the seed cites § 8.01-244(B). Confirm the citation.",
    ],
  ),
  "VA-CODE-8.01-246-SOL-CONTRACT": seed(
    "Contract statute of limitations (5-year written-contract default)",
    [
      "Computes the 5-year written-contract period only. Oral (3 years), sealed (10 years) and UCC sales (4 years) periods appear as notes and are not computed.",
    ],
  ),
  "VA-CODE-8.01-229-A-TOLLING-MINORS": seed(
    "Tolling for minority or incapacity",
    [],
  ),

  // ── Responsive pleadings (seed) ─────────────────────────────────────────
  "VA-RULE-3.8-RESPONSIVE-PLEADING": seed(
    "Responsive pleading due (state court)",
    [
      "Bundled Rule 3:8 text also sets 60 days (90 days if addressed outside Virginia) after a waiver-of-service request was sent under Code § 8.01-286.1. The seed models only the 21-day period after service.",
    ],
    ["3:8", "1:9"],
  ),
  "VA-RULE-3.13-COUNTERCLAIM-REPLY": seed(
    "Response to counterclaim",
    [
      "Citation mismatch: in the bundled rulebook, Rule 3:13 is “Third-Party Practice.” The 21-day counterclaim-response text appears in Rule 3:9(c) (“The plaintiff must file pleadings in response to such counterclaim within 21 days after it is served.”). The seed's citation is shown unchanged.",
      RULE_1_7,
    ],
    ["3:9", "3:13", "1:7"],
  ),
  "US-FRCP-12-A-RESPONSIVE-PLEADING": seed("Answer due (federal court)", []),

  // ── Discovery responses (seed) ──────────────────────────────────────────
  "VA-RULE-4.8-INTERROGATORY-RESPONSE": seed(
    "Interrogatory answers due",
    [
      "Seed vs. bundled text: the seed's note says a defendant served with interrogatories alongside the complaint has until the later of 21 days or the responsive-pleading deadline. Rule 4:8 text says “a defendant may serve answers or objections within 28 days after service of the complaint upon that defendant.” The 28-day period is not computed.",
      RULE_1_7,
    ],
    ["4:8", "1:7"],
  ),
  "VA-RULE-4.9-PRODUCTION-RESPONSE": seed(
    "Document request response due",
    [
      "Seed vs. bundled text: the seed's note says a defendant served with the complaint has until the later of 21 days or the responsive-pleading deadline. Rule 4:9 text says “a defendant may serve a response within 28 days after service of the complaint upon that defendant.” The 28-day period is not computed.",
      RULE_1_7,
    ],
    ["4:9", "1:7"],
  ),
  "VA-RULE-4.11-ADMISSION-RESPONSE": seed(
    "Request for admission response due (deemed admitted if missed)",
    [
      "Bundled Rule 4:11 text adds that, unless the court shortens the time, “a defendant is not required to serve answers or objections before the expiration of 28 days after service of the complaint upon him.” The seed omits this; it is not computed.",
      RULE_1_7,
    ],
    ["4:11", "1:7"],
  ),

  // ── Service of process (seed) ───────────────────────────────────────────
  "VA-CODE-8.01-275.1-SERVICE-DEADLINE": seed("Serve process (12 months from filing)", []),

  // ── Trial-date deadlines (rulebook text) ────────────────────────────────
  "VA-UPSO-II-DISCOVERY-COMPLETE": trial("Discovery complete"),
  "VA-UPSO-II-TRIAL-DEPOSITIONS": trial("Last day for depositions in lieu of live testimony"),
  "VA-UPSO-III-PLAINTIFF-EXPERTS": trial("Plaintiff-side experts identified"),
  "VA-UPSO-III-DEFENDANT-EXPERTS": trial("Defendant-side experts identified"),
  "VA-UPSO-III-RESPONSIVE-EXPERTS": trial("Responsive experts identified"),
  "VA-UPSO-V-EXHIBIT-WITNESS-LISTS": trial("Exhibit and witness lists exchanged and filed"),
  "VA-UPSO-V-EXHIBIT-OBJECTIONS": trial("Objections to exhibits and witnesses filed"),
  "VA-UPSO-VIII-WITNESS-SUBPOENAS": trial("Witness subpoenas served (encouraged)"),
  "VA-UPSO-X-JURY-INSTRUCTIONS": trial("Proposed jury instructions exchanged"),
  "VA-UPSO-XI-DEPOSITION-DESIGNATIONS": trial("Non-party deposition designations exchanged"),
  "VA-UPSO-XI-DEPOSITION-ISSUES-HEARD": trial("Deposition objections heard"),
  "VA-RULE-1.19-FINAL-PRETRIAL-CONFERENCE": {
    label: "Request final pretrial conference (trials of 5+ days)",
    provenance: "rulebook-text",
    status: "unverified",
    verifyNotes: [
      "Transcribed from Rule 1:19 text in the bundled rulebook, not from the source's curated rules.",
    ],
    ruleText: ["1:19"],
  },
};
