import { describe, expect, it } from "vitest";
import { endOfDay, isCalendarDate } from "./calendar-date.ts";

describe("isCalendarDate", () => {
	it.each(["2026-11-02", "2024-02-29", "2026-12-31", "1999-01-01"])(
		"%s is a date",
		(value) => {
			expect(isCalendarDate(value)).toBe(true);
		},
	);

	it.each([
		"2026-02-30",
		"2025-02-29",
		"2026-13-01",
		"2026-00-10",
		"2026-1-2",
		"26-11-02",
		"2026/11/02",
		"2026-11-02T10:00:00Z",
		" 2026-11-02",
		"",
		"tomorrow",
	])("%j is not", (value) => {
		expect(isCalendarDate(value)).toBe(false);
	});
});

describe("endOfDay", () => {
	it("is the last second of that day in UTC", () => {
		expect(endOfDay("2026-11-02")).toBe("2026-11-02T23:59:59Z");
	});
});
