// Synthetic: the headers are as Codeberg sent them on 2026-12-13.
import { describe, expect, it } from "vitest";
import { ietfRateLimit } from "./ietf-rate-limit.ts";

const now = new Date("2026-12-13T03:00:00.000Z");

describe("ietfRateLimit", () => {
	it("reads what is left, the size of the limit and when it resets", () => {
		expect(
			ietfRateLimit(
				{
					ratelimit: '"baseline";r=1999;t=600',
					"ratelimit-policy": '"baseline";q=2000;w=600',
				},
				now,
			),
		).toEqual({
			limit: 2000,
			remaining: 1999,
			resetAt: new Date("2026-12-13T03:10:00.000Z"),
		});
	});

	it("takes the limit that has the least left, and its own size when the policy names it", () => {
		expect(
			ietfRateLimit(
				{
					ratelimit: '"git_op";r=249;t=300, "baseline";r=1992;t=600',
					"ratelimit-policy": '"baseline";q=2000;w=600, "git_op";q=250;w=300',
				},
				now,
			),
		).toEqual({
			limit: 250,
			remaining: 249,
			resetAt: new Date("2026-12-13T03:05:00.000Z"),
		});
	});

	it("takes the largest size in the policy when the limit with the least left is not named there", () => {
		expect(
			ietfRateLimit(
				{
					ratelimit: '"git_op";r=249;t=600, "baseline";r=1992;t=600',
					"ratelimit-policy": '"baseline";q=2000;w=600',
				},
				now,
			)?.limit,
		).toBe(2000);
	});

	it("takes what is left as the size when no policy is sent", () => {
		expect(ietfRateLimit({ ratelimit: '"baseline";r=7;t=60' }, now)).toEqual({
			limit: 7,
			remaining: 7,
			resetAt: new Date("2026-12-13T03:01:00.000Z"),
		});
	});

	it("is nothing for headers that do not say", () => {
		expect(ietfRateLimit({}, now)).toBeUndefined();
		expect(ietfRateLimit({ ratelimit: "garbage" }, now)).toBeUndefined();
		expect(
			ietfRateLimit({ ratelimit: '"baseline";r=x;t=1' }, now),
		).toBeUndefined();
	});
});
