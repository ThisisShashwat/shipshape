import type { Recorded } from "../fetch/fixture.ts";
import {
	commitsUrl,
	languagesUrl,
	readmeUrl,
	repoUrl,
	treeUrl,
} from "../fetch/github-urls.ts";

/**
 * A tiny repository `o/<name>` for the tests: the answers GitHub gives for it, all carrying the same
 * rate-limit headers (`remaining` of 60, resetting at `resetAt`). Synthetic: it is not a recorded
 * repository, and nothing presents it as one.
 */
export function repositoryAnswers(
	name: string,
	remaining: number,
	resetAt = "2026-12-12T13:00:00Z",
): Recorded[] {
	const headers = {
		"x-ratelimit-limit": "60",
		"x-ratelimit-remaining": String(remaining),
		"x-ratelimit-reset": String(Date.parse(resetAt) / 1000),
	};
	const answer = (url: string, body: unknown): Recorded => ({
		url,
		status: 200,
		headers,
		body: typeof body === "string" ? body : JSON.stringify(body),
	});
	return [
		answer(repoUrl("o", name), {
			full_name: `o/${name}`,
			name,
			owner: { login: "o" },
			default_branch: "main",
			html_url: `https://github.com/o/${name}`,
		}),
		answer(treeUrl("o", name, "main"), { tree: [], truncated: false }),
		answer(readmeUrl("o", name), `# ${name}`),
		answer(languagesUrl("o", name), {}),
		answer(commitsUrl("o", name), []),
	];
}
