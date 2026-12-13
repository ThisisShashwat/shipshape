import { isNonPublicHost } from "../analyse/host.ts";
import { programById } from "../catalogue/programs/index.ts";
import { whyText } from "../catalogue/why-text.ts";
import type { Answers } from "../engine/run.ts";
import { nodeTransport } from "../fetch/node.ts";
import type { Transport } from "../fetch/transport.ts";
import type { Facts } from "../model/facts.ts";
import type { ProgramPack } from "../model/program.ts";
import type { Report } from "../model/report.ts";
import { reviewComment } from "../report/comment.ts";
import { toMarkdown } from "../report/markdown.ts";
import { parseAnswers } from "./answers.ts";
import type { Deps, Io } from "./io.ts";

/** How many reads the command line has under way at once. */
export const concurrency = 3;

/** The token from the environment, or nothing. It comes from nowhere else, so it cannot show up in a command line. */
export function tokenFrom(env: Io["env"]): string | undefined {
	const token = env.GITHUB_TOKEN?.trim();
	return token ? token : undefined;
}

/**
 * The transport of the command line. It refuses local and private addresses, for the first address
 * and for every redirect, so a link in a submission cannot send the check into the reader's own
 * network, and it sends the token to api.github.com only.
 */
export function transportFor(token: string | undefined, deps: Deps): Transport {
	return (
		deps.transport ??
		nodeTransport({
			...(token ? { token } : {}),
			refuseHost: isNonPublicHost,
			...(deps.fetch ? { fetch: deps.fetch } : {}),
		})
	);
}

/** Why nothing could be checked, when the repository could not be read for a reason that is not about the project. */
export function blockedReason(
	facts: Facts,
	hasToken: boolean,
): string | undefined {
	const repo = facts.repo;
	if (!repo || repo.ok) return undefined;
	const { why } = repo;
	if (
		why.reason !== "network" &&
		why.reason !== "timeout" &&
		why.reason !== "rate-limited"
	) {
		return undefined;
	}
	const hint =
		why.reason === "rate-limited" && !hasToken
			? " Put a GitHub token in the GITHUB_TOKEN environment variable to raise the limit to 5,000 requests an hour."
			: "";
	return `the repository could not be read: ${whyText(why)}.${hint}`;
}

/** The engine's option for a program given by its id: the pack, or nothing. The command line has checked the id already. */
export function programOption(id: string | undefined): {
	program?: ProgramPack;
} {
	const program = id === undefined ? undefined : programById.get(id);
	return program ? { program } : {};
}

/**
 * The answers file read and checked, or the sentence that says what is wrong with it. A file that is
 * not there yet is an empty one when `mayCreate` is set: `--ask` makes it.
 */
export async function loadAnswers(
	path: string | undefined,
	io: Io,
	mayCreate = false,
): Promise<{ answers: Answers } | { message: string }> {
	if (path === undefined) return { answers: {} };
	if (mayCreate && !(await io.exists(path))) return { answers: {} };
	let text: string;
	try {
		text = await io.readFile(path);
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error);
		return { message: `the answers file ${path} cannot be read: ${reason}` };
	}
	const parsed = parseAnswers(text);
	return "message" in parsed
		? { message: `${path}: ${parsed.message}` }
		: parsed;
}

/** The full Markdown report, then the review comment under a heading of its own: what `--md` prints and what a batch writes for a row. */
export function markdownWithComment(report: Report): string {
	return `${toMarkdown(report)}\n## Review comment to paste\n\n${reviewComment(report)}`;
}
