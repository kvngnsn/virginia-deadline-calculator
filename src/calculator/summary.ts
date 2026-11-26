/**
 * Docket summary helpers, ported from the source app's docket module.
 * The source defaulted `today` to the system clock; here it is required so
 * the library never reads the clock.
 */

/** Calendar dates stay date-only: slicing avoids a UTC parse shifting a day. */
export function dateKey(value: string): string {
  return value.slice(0, 10);
}

/** Count of incomplete deadlines in the next 30 calendar days (today included) and the next one due. */
export function deadlineSummary(
  deadlines: Array<{ dueDate: string; completed: boolean }>,
  today: string,
): { upcomingDeadlineCount: number; nextDeadline: string | null } {
  const end = new Date(`${today}T12:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 30);
  const cutoff = end.toISOString().slice(0, 10);
  const future = deadlines
    .filter((d) => !d.completed && dateKey(d.dueDate) >= today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  return {
    upcomingDeadlineCount: future.filter((d) => dateKey(d.dueDate) < cutoff).length,
    nextDeadline: future[0]?.dueDate ?? null,
  };
}
