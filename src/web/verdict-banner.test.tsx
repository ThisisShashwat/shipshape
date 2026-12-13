// @vitest-environment happy-dom
import { cleanup, render } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { reportOf } from "../report/test-report.ts";
import { VerdictBanner } from "./components/verdict-banner.tsx";

// Synthetic: the reports are made by hand.

afterEach(() => {
	cleanup();
});

const typeLine = (
	confidence: string,
	overridden: boolean,
	chosen = ["cli"],
) => {
	const { container } = render(
		<VerdictBanner
			report={reportOf("ready", [], {
				types: {
					chosen: chosen as never,
					detected: [],
					overridden,
					confidence,
				},
			})}
		/>,
	);
	return container.querySelector(".small")?.textContent;
};

describe("the project type line of the verdict banner", () => {
	it.each(["medium", "low"])(
		"says how to choose another type for a type detected with %s confidence",
		(confidence) => {
			expect(typeLine(confidence, false)).toContain(
				`Project type: cli (${confidence} confidence; if it is wrong, choose the right one above and check again)`,
			);
		},
	);

	it("leaves the hint out for a type detected with high confidence", () => {
		expect(typeLine("high", false)).toContain(
			"Project type: cli (high confidence).",
		);
	});

	it("leaves the hint out for a type the person chose", () => {
		expect(typeLine("low", true)).toContain(
			"Project type: cli (chosen by you)",
		);
	});

	it("keeps its own message for a type nobody knows", () => {
		expect(typeLine("low", false, [])).toContain(
			"not recognised (choose one above and check again)",
		);
		expect(typeLine("low", false, [])).not.toContain("if it is wrong");
	});
});
