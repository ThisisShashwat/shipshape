import type { HeaderMap } from "./transport.ts";

/**
 * The rate limit as a host that follows the IETF draft sends it (Codeberg): `ratelimit:
 * "baseline";r=1999;t=600` (what is left, and the seconds until it resets), one entry for each limit
 * that applies, and `ratelimit-policy: "baseline";q=2000;w=600` (the size of each limit). The entry
 * with the least left is the one that matters. `reset` is that many seconds after `now`.
 */
export function ietfRateLimit(
	headers: HeaderMap,
	now: Date,
): { limit: number; remaining: number; resetAt: Date } | undefined {
	const left = entriesOf(headers.ratelimit).filter(
		(entry) => entry.r !== undefined && entry.t !== undefined,
	);
	const tightest = left.sort((a, b) => (a.r ?? 0) - (b.r ?? 0))[0];
	if (tightest?.r === undefined || tightest.t === undefined) return undefined;
	const policies = entriesOf(headers["ratelimit-policy"]);
	const sized =
		policies.find((policy) => policy.name === tightest.name)?.q ??
		Math.max(0, ...policies.map((policy) => policy.q ?? 0));
	return {
		limit: sized > 0 ? sized : tightest.r,
		remaining: tightest.r,
		resetAt: new Date(now.getTime() + tightest.t * 1000),
	};
}

type Entry = { name: string; r?: number; t?: number; q?: number };

/** `"baseline";r=1999;t=600, "git_op";r=249;t=600` as entries, each with the numbers it names. */
function entriesOf(value: string | undefined): Entry[] {
	return (value ?? "").split(",").flatMap((part): Entry[] => {
		const [head, ...params] = part.split(";");
		const name = head?.replaceAll('"', "").trim() ?? "";
		if (name === "") return [];
		const entry: Entry = { name };
		for (const param of params) {
			const [key, raw] = param.trim().split("=");
			const number = Number(raw);
			if (
				(key === "r" || key === "t" || key === "q") &&
				Number.isFinite(number)
			) {
				entry[key] = number;
			}
		}
		return [entry];
	});
}
