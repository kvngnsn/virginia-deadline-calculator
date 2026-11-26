/**
 * Deadlines counted back from the trial date.
 *
 * NOT part of the source app's curated rule set. Each entry is transcribed
 * from official text in the source app's bundled rulebook (see
 * src/data/rule-text.ts): the Uniform Pretrial Scheduling Order (Part One
 * Appendix of Forms § 3, entered under Rule 1:18) and Rule 1:19. Each
 * `description` is a verbatim sentence from that text;
 * tests/rulebook-crosscheck.test.ts checks every one against the excerpt.
 *
 * Every entry is "verify": the Uniform Order applies only if the court
 * entered it. A court's own scheduling order controls, and ¶ XII lets the
 * court modify any of these limits for good cause.
 *
 * Arithmetic: "N days before trial" is the trial date minus N calendar
 * days. When that lands on a weekend or holiday, the date rolls BACK to
 * the previous court day — the convention the source schema documents for
 * "X days before" deadlines. "Two business days" uses court days.
 */

import type { Rule } from "../schema/rule.js";

const UPSO_URL = "https://www.vacourts.gov/static/courts/scv/rulesofcourt.pdf";
const UPSO = "Va. Sup. Ct. R. 1:18, App. § 3 (Uniform Pretrial Scheduling Order)";
const MODIFY =
  "¶ XII: “Upon motion, the time limits and prohibitions contained in this order may be waived or modified by leave of court for good cause shown.”";

function trialRule(args: {
  id: string;
  paragraph: string;
  category: "PRETRIAL_DEADLINE" | "EXPERT_DISCLOSURE_DEADLINE";
  days: number;
  unit?: "calendar_days" | "court_days";
  description: string;
  extensions?: string[];
  citation?: string;
  sourceUrl?: string;
}): Rule {
  return {
    id: args.id,
    category: args.category,
    citation: args.citation ?? `${UPSO} ¶ ${args.paragraph}`,
    jurisdictions: ["VA"],
    appliesToDocuments: [],
    phase: ["lit"],
    effectiveFrom: null,
    effectiveUntil: null,
    description: args.description,
    structuredRule: {
      category: args.category,
      trigger: { kind: "event", eventType: "trial" },
      timeSpec: {
        amount: args.days,
        unit: args.unit ?? "calendar_days",
        direction: "before",
        rounding: "previous_court_day",
      },
      extensions: args.extensions ?? [MODIFY],
    },
    sourceUrl: args.sourceUrl ?? UPSO_URL,
    conditions: [],
    interpretingCases: [],
  } as Rule;
}

export const vaTrialRules: Rule[] = [
  trialRule({
    id: "VA-UPSO-II-DISCOVERY-COMPLETE",
    paragraph: "II",
    category: "PRETRIAL_DEADLINE",
    days: 30,
    description:
      "The parties must complete discovery, including depositions, by 30 days before trial; however, depositions taken in lieu of live testimony at trial will be permitted until 15 days before trial.",
    extensions: [
      "¶ II: “\"Complete\" means that all interrogatories, requests for production, requests for admissions and other discovery must be served sufficiently in advance of trial to allow a timely response at least 30 days before trial.”",
      MODIFY,
    ],
  }),
  trialRule({
    id: "VA-UPSO-II-TRIAL-DEPOSITIONS",
    paragraph: "II",
    category: "PRETRIAL_DEADLINE",
    days: 15,
    description:
      "The parties must complete discovery, including depositions, by 30 days before trial; however, depositions taken in lieu of live testimony at trial will be permitted until 15 days before trial.",
  }),
  trialRule({
    id: "VA-UPSO-III-PLAINTIFF-EXPERTS",
    paragraph: "III",
    category: "EXPERT_DISCLOSURE_DEADLINE",
    days: 90,
    description:
      "If requested in discovery, plaintiff’s, counter-claimant's, third party plaintiff’s, and cross-claimant’s experts must be identified on or before 90 days before trial.",
  }),
  trialRule({
    id: "VA-UPSO-III-DEFENDANT-EXPERTS",
    paragraph: "III",
    category: "EXPERT_DISCLOSURE_DEADLINE",
    days: 60,
    description:
      "If requested in discovery, defendant’s and all other opposing experts must be identified on or before 60 days before trial.",
  }),
  trialRule({
    id: "VA-UPSO-III-RESPONSIVE-EXPERTS",
    paragraph: "III",
    category: "EXPERT_DISCLOSURE_DEADLINE",
    days: 45,
    description:
      "If requested in discovery, experts or opinions responsive to new matters raised in the opposing parties, identification of experts must be designated no later than 45 days before trial.",
  }),
  trialRule({
    id: "VA-UPSO-V-EXHIBIT-WITNESS-LISTS",
    paragraph: "V",
    category: "PRETRIAL_DEADLINE",
    days: 15,
    description:
      "Counsel of record must exchange 15 days before trial a list specifically identifying each exhibit to be introduced at trial, copies of any exhibits not previously supplied in discovery, and a list of witnesses proposed to be introduced at trial.",
    extensions: [
      "¶ V: “The lists of exhibits and witnesses must be filed with the Clerk of the Court simultaneously therewith but the exhibits should not then be filed.”",
      MODIFY,
    ],
  }),
  trialRule({
    id: "VA-UPSO-V-EXHIBIT-OBJECTIONS",
    paragraph: "V",
    category: "PRETRIAL_DEADLINE",
    days: 5,
    description:
      "Any objections to exhibits or witnesses must state the legal reasons therefor except on relevancy grounds, and must be filed with the Clerk of the Court and a copy delivered to opposing counsel at least five days before trial or the objections will be deemed waived absent leave of court for good cause shown.",
  }),
  trialRule({
    id: "VA-UPSO-VIII-WITNESS-SUBPOENAS",
    paragraph: "VIII",
    category: "PRETRIAL_DEADLINE",
    days: 10,
    description:
      "Early filing of a request for witness subpoenas is encouraged so that such subpoenas may be served at least 10 days before trial.",
    extensions: [
      "Worded as encouraged, not required. File the subpoena request early enough for service by this date.",
      MODIFY,
    ],
  }),
  trialRule({
    id: "VA-UPSO-X-JURY-INSTRUCTIONS",
    paragraph: "X",
    category: "PRETRIAL_DEADLINE",
    days: 2,
    unit: "court_days",
    description:
      "Counsel of record, unless compliance is waived by the court, must, two business days before a civil jury trial date, exchange proposed jury instructions.",
    extensions: [
      "Jury trials only.",
      "“Business days” are counted as court days in the source calendar (weekends and listed holidays skipped).",
      MODIFY,
    ],
  }),
  trialRule({
    id: "VA-UPSO-XI-DEPOSITION-DESIGNATIONS",
    paragraph: "XI",
    category: "PRETRIAL_DEADLINE",
    days: 30,
    description:
      "Other than trial depositions taken after completion of discovery under Paragraph II, designations of portions of non-party depositions, other than for rebuttal or impeachment, must be exchanged no later than 30 days before trial, except for good cause shown or by agreement of counsel.",
    extensions: [
      "¶ XI also gives non-designating parties seven days after the proponent’s designation to object or counter-designate. That deadline runs from the designation date and is not computed here.",
      MODIFY,
    ],
  }),
  trialRule({
    id: "VA-UPSO-XI-DEPOSITION-ISSUES-HEARD",
    paragraph: "XI",
    category: "PRETRIAL_DEADLINE",
    days: 5,
    description:
      "Further, it becomes the obligation of the non-designating parties to bring any objections or other unresolved issues to the court for hearing no later than 5 days before the day of trial.",
  }),
  trialRule({
    id: "VA-RULE-1.19-FINAL-PRETRIAL-CONFERENCE",
    paragraph: "",
    category: "PRETRIAL_DEADLINE",
    days: 45,
    citation: "Va. Sup. Ct. R. 1:19",
    sourceUrl: `${UPSO_URL}#page=32`,
    description:
      "In cases set for trial for five days or more, upon request of any counsel of record, made at least 45 days before trial, the court must schedule a final pretrial conference within an appropriate time before commencement of trial.",
    extensions: [
      "Applies only to cases set for trial for five days or more, and only if counsel wants to require a final pretrial conference.",
    ],
  }),
];
