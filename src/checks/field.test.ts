import { describe, expect, it } from "vitest";
import type { Submission } from "../model/submission.ts";
import { fieldChecks } from "./field.ts";
import { contextOf, fullSubmission } from "./test-facts.ts";

const run = (id: string, submission: Submission) => {
	const check = fieldChecks[id];
	if (!check) throw new Error(`no check ${id}`);
	return check(contextOf({ submission }));
};

describe("the field checks (synthetic submissions)", () => {
	it.each([
		["FIELD-CODE-URL", "codeUrl", "Code URL"],
		["FIELD-PLAY-URL", "playableUrl", "Playable URL"],
		["FIELD-SHOT", "screenshotUrl", "Screenshot"],
		["FIELD-DESC", "description", "Description"],
	] as const)("%s is met by a given %s and shows it", (id, field, label) => {
		const outcome = run(id, fullSubmission);
		expect(outcome.kind).toBe("met");
		expect(outcome).toMatchObject({
			evidence: [{ label, value: fullSubmission[field] }],
		});
	});

	it.each([
		["FIELD-CODE-URL", { ...fullSubmission, codeUrl: "" }],
		["FIELD-PLAY-URL", { ...fullSubmission, playableUrl: "   " }],
		["FIELD-SHOT", { ...fullSubmission, screenshotUrl: undefined }],
		["FIELD-DESC", { ...fullSubmission, description: "\n\t " }],
	])("%s is not met by an empty, blank or missing field", (id, submission) => {
		const outcome = run(id, submission);
		expect(outcome.kind).toBe("notMet");
		expect(outcome).toMatchObject({ evidence: [{ value: "(empty)" }] });
	});

	it("shows the field trimmed, and a long description cut with its start kept", () => {
		const trimmed = run("FIELD-CODE-URL", {
			...fullSubmission,
			codeUrl: "  https://github.com/o/r \n",
		});
		expect(trimmed).toMatchObject({
			evidence: [{ value: "https://github.com/o/r" }],
		});
		const long = "word ".repeat(100);
		const outcome = run("FIELD-DESC", { ...fullSubmission, description: long });
		const shown =
			outcome.kind === "met" ? (outcome.evidence[0]?.value ?? "") : "";
		expect(shown.length).toBeLessThan(long.length);
		expect(shown.startsWith("word word")).toBe(true);
		expect(shown.endsWith("...")).toBe(true);
	});
});
