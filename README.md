# virginia-deadline-calculator

Compute Virginia civil-litigation deadlines (personal-injury focus) from case dates, with the rule, citation and arithmetic behind every date.

> **Not legal advice.** Outputs are drafts for attorney review. No rule here has been verified. Check every date against official sources and your court's scheduling order before relying on it.

Rules/data as of the AttorneyOS snapshot, Nov 2026. Official rule-text excerpts captured 2026-10-15.

## What it does

- Takes case events (injury, death, complaint filed, complaint served, counterclaim served, discovery served, trial date) and an optional court.
- Returns a sorted deadline list. Each row has the rule name, citation, due date, days remaining, a plain-English "how computed" line, and the rule's own notes.
- Puts a **verify** badge on every row with a known problem, such as a disagreement between the source rule set and the official text, or a date the source holiday calendar may get wrong. Rules that need a hand-computed date are listed separately as **manual entry**.
- Rolls weekend and holiday due dates forward for "within N days after" rules, and back for "N days before trial" rules.
- Exports to `.ics` (all-day calendar events) and `.csv`.
- Pure TypeScript with one runtime dependency (`zod`). No server, no network, no clock reads.

## Demo

`https://kvngnsn.github.io/virginia-deadline-calculator/`

The demo is `docs/index.html` plus the committed bundle `docs/app.js`. Open it straight from disk and it works offline. Everything runs in the browser; nothing you type is sent anywhere. **Load sample matter** fills in a fictional case (Doe v. Roe).

## Quick start

```bash
npm install github:kvngnsn/virginia-deadline-calculator
```

```ts
import { calculateDeadlines, toICS, toCSV } from "virginia-deadline-calculator";

const result = calculateDeadlines({
  court: "va-circuit",            // or "va-gdc", "federal-va"
  asOf: "2026-04-27",             // required: the library never reads the clock
  events: {
    injury: "2024-05-22",
    complaintServed: "2026-04-18",
    trial: "2027-03-15",
  },
});

result.deadlines[0];
// {
//   label: "Responsive pleading due (state court)", citation: "Va. Sup. Ct. R. 3:8",
//   rawDate: "2026-05-09", dueDate: "2026-05-11", weekday: "Monday", daysRemaining: 14,
//   howComputed: "Summons and complaint served 2026-04-18 plus 21 calendar days = 2026-05-09 (Sat). Not a court day (...), so moved forward to 2026-05-11 (Mon) ...",
//   verify: true, verifyReasons: ["Bundled Rule 3:8 text also sets 60 days ..."], ...
// }
result.manual;   // rules that need a hand-computed date (tolling)
result.missing;  // rules that would run if you entered another date
toICS(result);   // calendar file text
toCSV(result);   // spreadsheet text
```

Lower-level pieces are exported too: the `Rule` schema (zod), `computeDeadlines`, `filterApplicableRules`, the court-day calendar (`isCourtDay`, `nextCourtDay`, `courtDayAdd`, `holidayNames`), `calendarCaveat`, the rule data (`vaCoreRules`, `vaTrialRules`, `RULE_REVIEW`), the official text excerpts (`RULE_TEXT`), and `legacyRuleEngine` (see below).

## How it works

1. **Rules are data.** Each rule is a zod-validated object: trigger event, amount, unit (calendar days, court days, months, years), direction, and rounding (`next_court_day`, `previous_court_day`, `none`).
2. **The court picks the rule set.** Virginia circuit court runs every Virginia rule. General district court runs statutes of limitations only (Rules 3:1 and 4:0 limit Parts Three and Four to circuit courts, and the source has no district-court procedure rules). U.S. district court runs the one federal rule in the source plus Virginia statutes of limitations. This mapping is the calculator's, not the source app's.
3. **The evaluator does the arithmetic** (ported from the source package), then applies rounding with the court-day calendar. Federal rules use the federal holiday list; everything else uses the source's Virginia list.
4. **The calculator explains each date** and attaches verify reasons: per-rule review notes plus calendar checks.

### Weekend and holiday handling

- *Within N days after* rules (answers, discovery responses, the 12-month service deadline) roll a weekend or holiday due date **forward** to the next court day. This is the source calendar's `next_court_day` rounding; the output cites Va. Code § 1-210(B) for comparison. The source code itself cites no authority for it.
- *Statutes of limitations* do **not** roll (source rounding `none`). When the date lands on a weekend or holiday, the row gets a verify note: Va. Code § 1-210(C) may allow filing on the next day the clerk's office is open. The earlier date is shown.
- *N days before trial* rules roll **back** to the previous court day. That is the convention the source schema documents for "before" deadlines, not something the rule text says. Rows that roll get a note saying so.
- "Two business days" (jury instructions) is counted in court days.

### Holiday calendar: verify

The Virginia holiday list is ported unchanged from the source: the 11 federal holidays plus Lee-Jackson Day, the day after Thanksgiving, and Christmas Eve, with Friday/Monday observance. Compared with current Va. Code § 2.2-3300 (checked on law.lis.virginia.gov, Nov 2026):

| Day | Source calendar | Current § 2.2-3300 | What the calculator does |
|---|---|---|---|
| Lee-Jackson Day (3rd Fri in Jan) | holiday | not listed | keeps the source roll; flags it and gives the earlier date it might be |
| Christmas Eve | holiday | not listed | same |
| Election Day (Tue after 1st Mon in Nov) | court day | legal holiday | keeps the earlier date; flags it |
| Dec 31 when Jan 1 is a Saturday | court day (source bug writes `YYYY-01-00`) | observed holiday | keeps the earlier date; flags it (both calendars) |

Court closures ordered by the Governor or a court (§ 1-210(F)) are not modeled.

## Rules implemented

Every rule below is **unverified**: the source kept no verification record. "Verify notes" counts the specific problems the calculator shows for that rule.

### From the source app's curated rule set (`src/rules/va-core-rules.ts`, unchanged)

| Rule | Citation | Trigger | Period | Rounding | Verify notes |
|---|---|---|---|---|---|
| Personal injury statute of limitations | Va. Code § 8.01-243(A) | injury | 2 years after | none | none (calendar notes when they apply) |
| Medical malpractice statute of limitations | Va. Code § 8.01-243.1 | medical malpractice act or omission | 2 years after | none | 1: exceptions not computed |
| Wrongful death statute of limitations | Va. Code § 8.01-244(B) | death | 2 years after | none | 1: source records a citation correction from § 8.01-243.2 |
| Contract statute of limitations | Va. Code § 8.01-246 | contract breach | 5 years after (written) | none | 1: oral, sealed and UCC periods not computed |
| Tolling for minority or incapacity | Va. Code § 8.01-229(A) | none (manual entry) | n/a | n/a | manual entry |
| Responsive pleading (state) | Va. Sup. Ct. R. 3:8 | complaint served | 21 days after | next court day | 1: 60/90-day waiver periods not modeled |
| Response to counterclaim | Va. Sup. Ct. R. 3:13 (as cited by the seed) | counterclaim served | 21 days after | next court day | 2: **citation mismatch**, Rule 1:7 |
| Answer (federal) | Fed. R. Civ. P. 12(a)(1)(A)(i) | complaint served | 21 days after | next court day (federal calendar) | none |
| Interrogatory answers | Va. Sup. Ct. R. 4:8(d) | interrogatories served | 21 days after | next court day | 2: 28-day defendant period, Rule 1:7 |
| Document request response | Va. Sup. Ct. R. 4:9(b) | requests for production served | 21 days after | next court day | 2: 28-day defendant period, Rule 1:7 |
| Request for admission response | Va. Sup. Ct. R. 4:11(a) | requests for admission served | 21 days after | next court day | 2: 28-day defendant period, Rule 1:7 |
| Service of process | Va. Code § 8.01-275.1 | complaint filed | 12 months after | next court day | none |

The seed also has 8 non-deadline rules, shipped as data but not calculated: Va. Sup. Ct. R. 1:4, 1:4(d) and 3:2 (pleading requirements), Va. Code § 8.01-296 (methods of service), § 8.01-262 (venue), § 17.1-513 and § 16.1-77 (subject-matter jurisdiction), and negligence elements (Atkinson v. Scheer, 256 Va. 448 (1998)).

### Trial-date deadlines transcribed from the bundled rule text (`src/rules/va-trial-rules.ts`)

These are **not** in the source's curated rule set. The source shipped the official text of the Rules of the Supreme Court of Virginia, and these entries are transcribed from it. Each rule's description is a verbatim sentence, and a test checks it against the excerpt. The Uniform Pretrial Scheduling Order applies only if the court entered it (Rule 1:18). Your court's own scheduling order controls, and ¶ XII lets the court change any limit for good cause. All carry a verify badge.

| Rule | Citation | Period before trial |
|---|---|---|
| Discovery complete | Va. Sup. Ct. R. 1:18, App. § 3 (Uniform Pretrial Scheduling Order) ¶ II | 30 days |
| Last day for depositions in lieu of live testimony | same ¶ II | 15 days |
| Plaintiff-side experts identified (if requested in discovery) | same ¶ III | 90 days |
| Defendant-side experts identified (if requested) | same ¶ III | 60 days |
| Responsive experts identified (if requested) | same ¶ III | 45 days |
| Exhibit and witness lists exchanged and filed | same ¶ V | 15 days |
| Objections to exhibits and witnesses filed | same ¶ V | 5 days |
| Witness subpoenas served (worded as encouraged) | same ¶ VIII | 10 days |
| Proposed jury instructions exchanged (jury trials) | same ¶ X | 2 business days |
| Non-party deposition designations exchanged | same ¶ XI | 30 days |
| Deposition objections brought for hearing | same ¶ XI | 5 days |
| Request a final pretrial conference (trials of 5+ days) | Va. Sup. Ct. R. 1:19 | 45 days |

Not modeled: ¶ XI's 7-day objection window, which runs from the designation date rather than the trial; ¶ IV and ¶ VII, which set no fixed day count; the eminent-domain alternate order (App. § 3-A); and hearing-relative notice rules (e.g. Rules 4:2 and 4:15).

## Source disagreements (reported, not resolved)

This port reports conflicts instead of guessing. Nothing in the seed was edited to fix these; each shows up as a verify note.

1. **Rule 3:13 vs 3:9(c).** The seed's counterclaim-response rule cites Rule 3:13. In the bundled rule text, Rule 3:13 is "Third-Party Practice"; the 21-day counterclaim-response sentence is in Rule 3:9(c). The day count agrees; the citation does not.
2. **Rules 4:8, 4:9, 4:11, defendant's 28 days.** The seed's notes say a defendant served with discovery alongside the complaint has until the later of 21 days or the responsive-pleading deadline. The rule text gives the defendant 28 days after service of the complaint (Rule 4:11's text says the defendant need not answer before then). The 28-day period is not computed.
3. **Rule 3:8 waiver periods.** The text adds 60 days (90 if addressed outside Virginia) after a waiver request under Code § 8.01-286.1. The seed models only the 21 days after service.
4. **Rule 1:7.** The text adds one or three days when a paper is served on counsel by certain methods (three days for mail). The seed never applies it; affected rows say so.
5. **Seed vs. test fixture.** The source package's fixture cites *Atrium Unit Owners Ass'n v. King*, 266 Va. 288 (2003) for negligence elements, and the seed cites *Atkinson v. Scheer*, 256 Va. 448 (1998). The fixture also has a "Fairfax Cir. Ct. Local R. 4(a)" 25-page limit that appears nowhere else. The fixtures are kept for the ported tests only and are not exported.
6. **Two engines, two behaviors.** The source app's production matcher (`legacyRuleEngine` here) applied no weekend/holiday rounding and treated court days as calendar days. The rule package this port is built on did both. This calculator uses the latter. Its test fixtures also use 30-day periods for "Rule 4:9(b)", which disagree with the seed and the text (21 days). They are synthetic test rows, not data.
7. **Generic defaults.** The source's formatting module defaulted to 30-day discovery responses and 30-day jury demands for any jurisdiction without database rules. Those defaults are not Virginia rules and are not ported.

## Changes from the source

- **Time-zone fix.** The source did date arithmetic with date-fns local-time helpers on UTC-midnight dates, so results moved by a day when a period crossed a daylight-saving change on a machine outside UTC. For example, 2026-03-01 plus 21 days came out as 2026-03-21 in US Eastern time. All arithmetic is now UTC, and `date-fns` is no longer a dependency. Leap-day anniversaries clamp to Feb 28 (2024-02-29 + 2 years = 2026-02-28), as date-fns did in UTC. The legacy engine overflows to Mar 1. Verify leap-day dates.
- Added the `PRETRIAL_DEADLINE` category for trial-date rules, which makes 29 categories. The ported schema test was updated to match.
- `Deadline.calculatedFrom.rawDate` records the pre-rounding date.
- Holiday lists carry names (`holidayNames`) so output can say which holiday caused a roll.
- The legacy engine reports skips through an `onSkip` callback instead of `console.info`.
- Test fixtures moved to `tests/fixtures/` and are not exported.

## Not included

AI document extraction and AI duplicate merging from the source (those need a model API), the database rule corpus the production engine read (not in the snapshot), and docket-row merging tied to the source database.

## Tests

```bash
npm install
npm test            # vitest run: 178 tests
npm run typecheck   # tsc --noEmit
npm run build       # emit dist/ (also runs on install from git)
npm run build:demo  # rebuild docs/app.js with esbuild
```

The tests include the ported rule-package and legacy-engine tests, plus new tests for the 2-year PI limitations period, weekend and holiday roll-forward, service-triggered responses, every trial-date rule, `.ics`/`.csv` output, holiday names and calendar caveats, rule text cross-checks, and time-zone independence under six zones.

## Provenance

Extracted from AttorneyOS, a Virginia personal-injury litigation app (2025–2026).

## Disclaimer

Not legal advice. This software and its outputs are drafts for attorney review, not a substitute for professional judgment. Deadlines depend on facts, tolling, court orders, local practice and rule amendments that this tool does not see. Verify every date against the official Code of Virginia, the Rules of the Supreme Court of Virginia, the applicable federal rules and your court's orders.

## License

MIT, Copyright (c) 2026 kvngnsn. The official rule-text excerpts in `src/data/rule-text.ts` are government text, offered as-is for reference.
