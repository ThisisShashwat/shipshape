import { describe, expect, it } from "vitest";
import type { Answer, Outcome, Status } from "../model/outcome.ts";
import type { Level, Mode } from "../model/rule.ts";
import { resolveStatus, statusOf } from "./status.ts";

const evidence = [{ label: "Found", value: "x" }];
const outcomes: Record<Outcome["kind"], Outcome> = {
	met: { kind: "met", summary: "ok", evidence },
	notMet: { kind: "notMet", summary: "no", evidence },
	borderline: { kind: "borderline", summary: "hm", evidence },
	needsPerson: { kind: "needsPerson", summary: "ask", evidence },
	unavailable: {
		kind: "unavailable",
		why: { reason: "browser-cors" },
		summary: "cannot read",
		evidence,
	},
	notApplicable: { kind: "notApplicable", summary: "n/a" },
};

describe("statusOf", () => {
	it.each<[Outcome["kind"], Level, Status]>([
		["met", "required", "pass"],
		["met", "recommended", "pass"],
		["notMet", "required", "fail"],
		["notMet", "recommended", "warn"],
		["borderline", "required", "warn"],
		["borderline", "recommended", "warn"],
		["needsPerson", "required", "review"],
		["needsPerson", "recommended", "review"],
		["unavailable", "required", "review"],
		["unavailable", "recommended", "review"],
		["notApplicable", "required", "na"],
		["notApplicable", "recommended", "na"],
	])("%s of a %s rule is %s", (kind, level, status) => {
		expect(statusOf(outcomes[kind], level)).toBe(status);
	});
});

describe("resolveStatus", () => {
	const assisted = (level: Level) => ({ level, mode: "assisted" as Mode });

	it.each<[Answer, Level, Status]>([
		["yes", "required", "pass"],
		["no", "required", "fail"],
		["no", "recommended", "warn"],
		["na", "required", "na"],
		["unsure", "required", "review"],
	])(
		"answer %s to an open question of a %s rule gives %s",
		(answer, level, status) => {
			expect(resolveStatus(outcomes.needsPerson, assisted(level), answer)).toBe(
				status,
			);
		},
	);

	it("an answer settles a question the environment could not read", () => {
		expect(
			resolveStatus(outcomes.unavailable, assisted("required"), "yes"),
		).toBe("pass");
		expect(
			resolveStatus(outcomes.unavailable, assisted("required"), "no"),
		).toBe("fail");
	});

	it("no answer keeps the status the outcome gives", () => {
		expect(
			resolveStatus(outcomes.needsPerson, assisted("required"), undefined),
		).toBe("review");
		expect(resolveStatus(outcomes.met, assisted("required"), undefined)).toBe(
			"pass",
		);
	});

	it("a person can say no to a borderline or passing assisted rule, and yes to a borderline one", () => {
		expect(
			resolveStatus(outcomes.borderline, assisted("required"), "yes"),
		).toBe("pass");
		expect(resolveStatus(outcomes.met, assisted("required"), "no")).toBe(
			"fail",
		);
	});

	it("data that already decided wins over an answer", () => {
		expect(resolveStatus(outcomes.notMet, assisted("required"), "yes")).toBe(
			"fail",
		);
		expect(
			resolveStatus(outcomes.notApplicable, assisted("required"), "yes"),
		).toBe("na");
	});

	it("an answer to an automated rule is ignored", () => {
		const automated = { level: "required" as Level, mode: "automated" as Mode };
		expect(resolveStatus(outcomes.notMet, automated, "yes")).toBe("fail");
		expect(resolveStatus(outcomes.met, automated, "no")).toBe("pass");
	});
});
