import { describe, expect, it } from "vitest";
import { projectTypes } from "../model/project-type.ts";
import { areas, type RuleMeta } from "../model/rule.ts";
import {
	appliesLabel,
	areaTitles,
	describeRules,
	programChoiceName,
	programDeadline,
	programStatusLabel,
	programStatusNote,
} from "./describe.ts";
import { rules } from "./index.ts";
import { programs } from "./programs/index.ts";

function rule(id: string, area: RuleMeta["area"]): RuleMeta {
	return {
		id,
		title: id,
		area,
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: [],
		sources: [],
		fix: "synthetic rule for a test",
	};
}

describe("appliesLabel", () => {
	it("says all and software as they are", () => {
		expect(appliesLabel("all")).toBe("all");
		expect(appliesLabel("software")).toBe("software");
	});

	it("lists a short list of types", () => {
		expect(appliesLabel(["cli", "library"])).toBe("cli, library");
		expect(appliesLabel(["hardware"])).toBe("hardware");
	});

	it("says a long list by what it leaves out", () => {
		const allButHardware = projectTypes.filter((type) => type !== "hardware");
		expect(appliesLabel(allButHardware)).toBe("all but hardware");
		const allButTwo = projectTypes.filter(
			(type) => type !== "hardware" && type !== "contribution",
		);
		expect(appliesLabel(allButTwo)).toBe("all but contribution, hardware");
	});

	it("gives every rule of the catalogue a label that is not empty", () => {
		for (const rule of rules) {
			expect(appliesLabel(rule.appliesTo).length, rule.id).toBeGreaterThan(0);
		}
	});
});

describe("programStatusLabel", () => {
	it.each([
		["upcoming", "upcoming, as of 2026-12-13"],
		["ongoing", "ongoing, as of 2026-12-13"],
		["ended", "ended, as of 2026-12-13"],
		["unlisted", "not in Hack Club's list of programs, as of 2026-12-13"],
	] as const)("says %s with the day", (status, label) => {
		expect(programStatusLabel({ status, statusObserved: "2026-12-13" })).toBe(
			label,
		);
	});

	it("says nothing for a pack with no status", () => {
		expect(programStatusLabel({})).toBeUndefined();
	});

	it.each(["upcoming", "ongoing"] as const)(
		"gives the end date of a %s program, with the day it was read",
		(status) => {
			expect(
				programStatusLabel({
					status,
					statusObserved: "2026-12-16",
					endDate: "2026-12-30",
				}),
			).toBe(`${status}, ends 2026-12-30 (as of 2026-12-16)`);
		},
	);

	it("leaves the end date out of an ended program's label and of an unlisted one's", () => {
		expect(
			programStatusLabel({
				status: "ended",
				statusObserved: "2026-12-16",
				endDate: "2026-12-14",
			}),
		).toBe("ended, as of 2026-12-16");
	});

	it("gives every program of the catalogue a label", () => {
		for (const pack of programs) {
			expect(programStatusLabel(pack), pack.id).toMatch(
				/(, as of |\(as of )\d{4}-\d{2}-\d{2}\)?$/,
			);
		}
	});
});

describe("programDeadline", () => {
	const torque = { status: "ongoing", endDate: "2026-12-30" } as const;

	it("gives the end date and the days to it, inside sixty days, today and past", () => {
		expect(programDeadline(torque, "2026-12-17")).toEqual({
			endDate: "2026-12-30",
			days: 13,
		});
		expect(programDeadline(torque, "2026-12-30")?.days).toBe(0);
		expect(programDeadline(torque, "2027-01-02")?.days).toBe(-3);
	});

	it("includes the sixtieth day before the end date and not the sixty-first", () => {
		expect(programDeadline(torque, "2026-10-31")?.days).toBe(60);
		expect(programDeadline(torque, "2026-10-30")).toBeUndefined();
	});

	it("gives nothing for no end date, or for a program that is not running", () => {
		expect(
			programDeadline({ status: "ongoing" }, "2026-12-17"),
		).toBeUndefined();
		for (const status of ["upcoming", "ended", "unlisted"] as const) {
			expect(
				programDeadline({ status, endDate: "2026-12-30" }, "2026-12-17"),
			).toBeUndefined();
		}
		expect(
			programDeadline({ endDate: "2026-12-30" }, "2026-12-17"),
		).toBeUndefined();
	});
});

describe("programChoiceName", () => {
	const today = "2026-12-17";

	it("says that an ended program has ended, with a date or without", () => {
		expect(programChoiceName({ name: "Macondo", status: "ended" }, today)).toBe(
			"Macondo (ended)",
		);
		expect(
			programChoiceName(
				{ name: "Fallen", status: "ended", endDate: "2026-12-14" },
				today,
			),
		).toBe("Fallen (ended)");
	});

	it("says nothing for any other status with no end date, or for a pack with none", () => {
		for (const status of ["upcoming", "ongoing", "unlisted"] as const) {
			expect(programChoiceName({ name: "Torque", status }, today)).toBe(
				"Torque",
			);
		}
		expect(programChoiceName({ name: "Mine" }, today)).toBe("Mine");
	});

	it("gives the end date of a running program that is within sixty days, and not one that is farther", () => {
		const torque = {
			name: "Torque",
			status: "ongoing",
			endDate: "2026-12-30",
		} as const;
		expect(programChoiceName(torque, today)).toBe("Torque (ends 2026-12-30)");
		expect(programChoiceName(torque, "2026-12-30")).toBe(
			"Torque (ends 2026-12-30)",
		);
		expect(programChoiceName(torque, "2026-10-31")).toBe(
			"Torque (ends 2026-12-30)",
		);
		expect(programChoiceName(torque, "2026-10-30")).toBe("Torque");
	});

	it("says that the end date has passed when the list still has the program running", () => {
		expect(
			programChoiceName(
				{ name: "Torque", status: "ongoing", endDate: "2026-12-30" },
				"2027-01-02",
			),
		).toBe("Torque (end date 2026-12-30 passed)");
	});

	it("gives an upcoming program's name alone, however near its end date", () => {
		expect(
			programChoiceName(
				{ name: "Torque", status: "upcoming", endDate: "2026-12-30" },
				today,
			),
		).toBe("Torque");
	});

	it("marks exactly the built-in programs that have ended", () => {
		const marked = programs
			.filter((pack) => programChoiceName(pack, today).endsWith("(ended)"))
			.map((pack) => pack.id)
			.sort();
		expect(marked).toEqual(["fallen", "horizons", "macondo", "polygon"]);
	});

	it("gives the end date of exactly the running built-in programs that close within sixty days of 2026-12-17", () => {
		const marked = programs
			.filter((pack) =>
				/\(ends \d{4}-\d{2}-\d{2}\)$/.test(programChoiceName(pack, today)),
			)
			.map((pack) => pack.id)
			.sort();
		expect(marked).toEqual([
			"cupid",
			"expedition",
			"fabricate",
			"hackcraft",
			"mipmap",
			"torque",
			"tty",
		]);
	});

	it("names no end date of any built-in program long before every one of them", () => {
		for (const pack of programs) {
			expect(programChoiceName(pack, "2026-06-01"), pack.id).not.toMatch(
				/\(ends |\(end date/,
			);
		}
	});
});

describe("programStatusNote", () => {
	const day = "2026-12-13";
	/** A day of the check long before every end date in the catalogue. */
	const early = "2026-06-01T00:00:00.000Z";
	const checked = "2026-12-16T09:30:00.000Z";

	it("says that an ended program takes no more submissions, with the day the list was read", () => {
		const note = programStatusNote(
			{
				name: "Macondo",
				status: "ended",
				statusObserved: day,
			},
			checked,
		);
		expect(note).toContain("shows Macondo as ended (as of 2026-12-13)");
		expect(note).toContain("more submissions are not expected");
	});

	it("says that a program the list does not have cannot be told to be running", () => {
		const note = programStatusNote(
			{
				name: "You Spud, We Spud",
				status: "unlisted",
				statusObserved: day,
			},
			checked,
		);
		expect(note).toContain(
			"You Spud, We Spud is not in Hack Club's list of programs (as of 2026-12-13)",
		);
		expect(note).toContain("cannot tell whether it still takes submissions");
	});

	it.each(["upcoming", "ongoing"] as const)(
		"says nothing for a %s program with no end date",
		(status) => {
			expect(
				programStatusNote(
					{ name: "Boba Drops", status, statusObserved: day },
					checked,
				),
			).toBeUndefined();
		},
	);

	it("says nothing for a pack that holds no status", () => {
		expect(programStatusNote({ name: "Mine" }, checked)).toBeUndefined();
	});

	it("names exactly the built-in programs that are ended or not listed, a long time before any end date", () => {
		const noted = programs
			.filter((pack) => programStatusNote(pack, early) !== undefined)
			.map((pack) => pack.id)
			.sort();
		expect(noted).toEqual(["fallen", "horizons", "macondo", "polygon", "spud"]);
	});
});

describe("programStatusNote, the end date of a running program", () => {
	const torque = {
		name: "Torque",
		status: "ongoing",
		statusObserved: "2026-12-16",
		endDate: "2026-12-30",
	} as const;

	it("gives the end date and how far off it is when it is within sixty days", () => {
		expect(programStatusNote(torque, "2026-12-16T09:30:00.000Z")).toBe(
			"Hack Club's list of programs gives Torque's end date as 2026-12-30 (as of 2026-12-16). That is in 14 days.",
		);
	});

	it("says today and tomorrow in words", () => {
		expect(programStatusNote(torque, "2026-12-30T23:59:59.000Z")).toContain(
			"That is today.",
		);
		expect(programStatusNote(torque, "2026-12-29T00:00:00.000Z")).toContain(
			"That is tomorrow.",
		);
	});

	it("goes by the day of the check, not the hour", () => {
		const night = programStatusNote(torque, "2026-12-16T23:59:59.000Z");
		const morning = programStatusNote(torque, "2026-12-16T00:00:00.000Z");
		expect(night).toBe(morning);
		expect(night).toContain("in 14 days");
	});

	it("says it on the sixtieth day before the end date and not on the sixty-first", () => {
		expect(programStatusNote(torque, "2026-10-31T12:00:00.000Z")).toContain(
			"in 60 days",
		);
		expect(
			programStatusNote(torque, "2026-10-30T12:00:00.000Z"),
		).toBeUndefined();
	});

	it("says nothing when the end date is far off", () => {
		expect(
			programStatusNote(
				{ ...torque, endDate: "2027-02-28" },
				"2026-12-16T09:30:00.000Z",
			),
		).toBeUndefined();
	});

	it("says the date has passed when the list still has the program running after it", () => {
		const note = programStatusNote(torque, "2027-01-02T08:00:00.000Z");
		expect(note).toContain("gives Torque's end date as 2026-12-30");
		expect(note).toContain(
			"which has passed: it may no longer take submissions",
		);
	});

	it("says nothing for a running program with no end date", () => {
		const { endDate, ...open } = torque;
		expect(programStatusNote(open, "2026-12-16T09:30:00.000Z")).toBeUndefined();
	});

	it("says nothing of an upcoming program's end date", () => {
		expect(
			programStatusNote(
				{ ...torque, status: "upcoming" },
				"2026-12-16T09:30:00.000Z",
			),
		).toBeUndefined();
	});

	it("keeps the ended note for an ended program that has an end date", () => {
		const note = programStatusNote(
			{ ...torque, status: "ended" },
			"2026-12-16T09:30:00.000Z",
		);
		expect(note).toContain("shows Torque as ended");
		expect(note).not.toContain("That is");
	});
});

describe("describeRules", () => {
	it("groups rules by area in report order, keeping the order within an area", () => {
		const groups = describeRules([
			rule("B-1", "readme"),
			rule("A-1", "code"),
			rule("B-2", "readme"),
		]);
		expect(groups.map((group) => group.area)).toEqual(["code", "readme"]);
		expect(groups[1]?.rules.map((r) => r.id)).toEqual(["B-1", "B-2"]);
	});

	it("leaves out areas that have no rules", () => {
		expect(describeRules([])).toEqual([]);
		expect(describeRules([rule("X-1", "report")])).toHaveLength(1);
	});

	it("titles every area", () => {
		for (const area of areas) {
			expect(areaTitles[area].length, area).toBeGreaterThan(0);
		}
	});

	it("puts every rule of the catalogue in exactly one group", () => {
		const groups = describeRules(rules);
		expect(groups).toHaveLength(areas.length);
		expect(groups.flatMap((group) => group.rules.map((r) => r.id))).toEqual(
			rules.map((r) => r.id),
		);
	});
});
