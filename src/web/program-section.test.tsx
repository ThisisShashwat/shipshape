// @vitest-environment happy-dom
import { cleanup, render } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import type { ProgramReport } from "../model/report.ts";
import { ProgramSection } from "./components/program-section.tsx";

// Synthetic: the program report is made by hand.

afterEach(() => {
	cleanup();
});

const torque: ProgramReport = {
	id: "torque",
	name: "Torque",
	page: "https://torque.example.test/rules",
	readOn: "2026-12-13",
	status: "ongoing",
	statusObserved: "2026-12-16",
	endDate: "2026-12-30",
	results: [],
	counts: { pass: 0, fail: 0, warn: 0, review: 0, na: 0 },
};

const statusOf = (program: ProgramReport, checkedAt: string) => {
	const { container } = render(
		<ProgramSection program={program} checkedAt={checkedAt} />,
	);
	return container.querySelector(".program-status")?.textContent;
};

describe("the end date of a running program in the program section", () => {
	it("says the date and how far off it is when it is within sixty days of the day of the check", () => {
		expect(statusOf(torque, "2026-12-16T10:00:00.000Z")).toBe(
			"Hack Club's list of programs gives Torque's end date as 2026-12-30 (as of 2026-12-16). That is in 14 days.",
		);
	});

	it("says the date has passed when the check is made after it", () => {
		expect(statusOf(torque, "2027-01-03T10:00:00.000Z")).toContain(
			"which has passed",
		);
	});

	it("says nothing for a far date or for no date", () => {
		expect(
			statusOf(
				{ ...torque, endDate: "2027-02-28" },
				"2026-12-16T10:00:00.000Z",
			),
		).toBeUndefined();
		const { endDate, ...open } = torque;
		expect(statusOf(open, "2026-12-16T10:00:00.000Z")).toBeUndefined();
	});
});
