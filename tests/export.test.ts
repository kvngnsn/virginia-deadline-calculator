import { describe, it, expect } from "vitest";
import { calculateDeadlines, toICS, toCSV, CSV_COLUMNS } from "../src/index.js";

const result = calculateDeadlines({
  asOf: "2026-04-27",
  events: { injury: "2024-05-22", complaintServed: "2026-04-18", counterclaimServed: "2026-06-01", trial: "2027-03-15" },
});

function unfold(ics: string): string[] {
  return ics.replace(/\r\n /g, "").split("\r\n");
}

describe("toICS", () => {
  const ics = toICS(result);
  const lines = unfold(ics);

  it("is a CRLF VCALENDAR with one all-day VEVENT per deadline", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/\n/);
    expect(lines.filter((l) => l === "BEGIN:VEVENT")).toHaveLength(result.deadlines.length);
    expect(lines).toContain("DTSTART;VALUE=DATE:20260522");
    expect(lines).toContain("DTEND;VALUE=DATE:20260523");
    expect(lines).toContain("DTSTAMP:20260427T000000Z");
  });

  it("folds every physical line to 75 octets or fewer", () => {
    for (const physical of ics.split("\r\n")) {
      expect(Buffer.byteLength(physical, "utf8")).toBeLessThanOrEqual(75);
    }
  });

  it("escapes text and marks verify rows in the summary", () => {
    expect(lines).toContain("SUMMARY:Personal injury statute of limitations (2 years)");
    expect(lines).toContain("SUMMARY:[VERIFY] Response to counterclaim");
    const desc = lines.find((l) => l.startsWith("DESCRIPTION:") && l.includes("3:13"))!;
    expect(desc).toContain("\\n");
    expect(desc).toContain("\\,");
    expect(desc).toContain("Not legal advice");
  });

  it("uses stable UIDs without an at-sign", () => {
    const uids = lines.filter((l) => l.startsWith("UID:"));
    expect(new Set(uids).size).toBe(uids.length);
    expect(uids).toContain("UID:vdc-VA-CODE-8.01-243-A-SOL-PI-20260522");
    for (const u of uids) expect(u).not.toContain("@");
  });
});

describe("toCSV", () => {
  const csv = toCSV(result);
  const rows = csv.trimEnd().split("\r\n");

  it("has a header, one row per deadline, then manual-entry rows", () => {
    expect(rows[0]).toBe(CSV_COLUMNS.join(","));
    expect(rows.filter((r) => /^\d{4}-\d{2}-\d{2},/.test(r))).toHaveLength(result.deadlines.length);
    expect(rows.filter((r) => r.startsWith("MANUAL ENTRY,"))).toHaveLength(result.manual.length);
    expect(rows[1]!.startsWith("2026-05-11,Monday,Responsive pleading due (state court),Va. Sup. Ct. R. 3:8,")).toBe(true);
  });

  it("quotes cells with commas or quotes and doubles embedded quotes", () => {
    expect(csv).toContain(',Date of injury 2024-05-22 plus 2 years = 2026-05-22 (Fri).,');
    expect(csv).toContain(',"Va. Sup. Ct. R. 1:18, App. § 3 (Uniform Pretrial Scheduling Order) ¶ II",');
    expect(csv).toContain('""Complete"" means');
  });

  it("guards against spreadsheet formula injection in text cells", () => {
    const evil = { ...result, deadlines: [{ ...result.deadlines[0]!, label: "=HYPERLINK(1)" }], manual: [] };
    expect(toCSV(evil)).toContain(",'=HYPERLINK(1),");
  });
});
