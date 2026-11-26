import type { CaseEventForRules } from "../evaluator/deadlines.js";

/**
 * Case events the calculator accepts, and the evaluator event each one
 * becomes. The event vocabulary (type/subtype strings) is the one the
 * source seed rules trigger on. The three case-level defaults the source
 * app synthesized for PI matters — injury date, complaint filed, complaint
 * served — map to `injury`, `filing/complaint` and `service/complaint`.
 */
export type CaseEventKey =
  | "injury"
  | "medicalMalpracticeAct"
  | "death"
  | "contractBreach"
  | "complaintFiled"
  | "complaintServed"
  | "counterclaimServed"
  | "interrogatoriesServed"
  | "productionRequestServed"
  | "admissionRequestServed"
  | "trial";

export interface CaseEventDefinition {
  key: CaseEventKey;
  label: string;
  help: string;
  group: "accrual" | "pleadings" | "discovery" | "trial";
  eventType: string;
  eventSubtype?: string;
}

/** Order matters: the evaluator uses the first matching event. */
export const CASE_EVENTS: readonly CaseEventDefinition[] = [
  { key: "injury", label: "Date of injury", help: "Date the injury occurred (accrual for the PI limitations period).", group: "accrual", eventType: "injury" },
  { key: "medicalMalpracticeAct", label: "Medical malpractice: act or omission", help: "Date of the health care provider's act or omission.", group: "accrual", eventType: "injury", eventSubtype: "medical_malpractice" },
  { key: "death", label: "Date of death", help: "Starts the wrongful death period.", group: "accrual", eventType: "death" },
  { key: "contractBreach", label: "Contract breach", help: "Accrual of a contract claim (not a PI event).", group: "accrual", eventType: "breach", eventSubtype: "contract" },
  { key: "complaintFiled", label: "Complaint filed", help: "Commencement of the action.", group: "pleadings", eventType: "filing", eventSubtype: "complaint" },
  { key: "complaintServed", label: "Summons and complaint served", help: "Service on the defendant.", group: "pleadings", eventType: "service", eventSubtype: "complaint" },
  { key: "counterclaimServed", label: "Counterclaim served", help: "Service of a counterclaim on the plaintiff.", group: "pleadings", eventType: "service", eventSubtype: "counterclaim" },
  { key: "interrogatoriesServed", label: "Interrogatories served on you", help: "Service of interrogatories.", group: "discovery", eventType: "service", eventSubtype: "interrogatories" },
  { key: "productionRequestServed", label: "Requests for production served on you", help: "Service of document requests.", group: "discovery", eventType: "service", eventSubtype: "request_for_production" },
  { key: "admissionRequestServed", label: "Requests for admission served on you", help: "Service of requests for admission.", group: "discovery", eventType: "service", eventSubtype: "request_for_admission" },
  { key: "trial", label: "Trial date", help: "First day of trial.", group: "trial", eventType: "trial" },
];

export function eventDefinition(key: CaseEventKey): CaseEventDefinition {
  const def = CASE_EVENTS.find((e) => e.key === key);
  if (!def) throw new Error(`Unknown case event: ${key}`);
  return def;
}

/** The case event that would trigger a rule with this trigger, if any. */
export function eventForTrigger(
  eventType: string,
  eventSubtype?: string,
): CaseEventDefinition | undefined {
  return (
    CASE_EVENTS.find((e) => e.eventType === eventType && e.eventSubtype === eventSubtype) ??
    CASE_EVENTS.find((e) => e.eventType === eventType)
  );
}

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parse `YYYY-MM-DD` to a UTC-midnight Date; null if malformed or not a real date. */
export function parseIsoDay(value: string): Date | null {
  const m = ISO_DAY.exec(value.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) {
    return null;
  }
  return date;
}

export function toRuleEvent(def: CaseEventDefinition, date: Date): CaseEventForRules {
  return { type: def.eventType, ...(def.eventSubtype ? { subtype: def.eventSubtype } : {}), eventDate: date };
}
