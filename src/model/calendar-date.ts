/** A calendar date as `YYYY-MM-DD`: the form is checked, and so is that the day exists. */
export function isCalendarDate(value: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const date = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** How many days from one calendar day to a later one (negative when the second is earlier). */
export function daysUntil(from: string, to: string): number {
	const day = 86_400_000;
	return Math.round(
		(Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / day,
	);
}

/** The last second of a calendar day, UTC: where an earlier submission made "on" that day ends. */
export const endOfDay = (date: string): string => `${date}T23:59:59Z`;
