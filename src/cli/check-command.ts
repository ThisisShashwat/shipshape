import { isNonPublicHost } from "../analyse/host.ts";
import { whyText } from "../catalogue/why-text.ts";
import { checkSubmission } from "../engine/check.ts";
import type { Answers } from "../engine/run.ts";
import { nodeTransport } from "../fetch/node.ts";
import type { Transport } from "../fetch/transport.ts";
import type { Facts } from "../model/facts.ts";
import type { Report } from "../model/report.ts";
import type { Submission } from "../model/submission.ts";
import { reviewComment } from "../report/comment.ts";
import { toJson } from "../report/json.ts";
import { toMarkdown } from "../report/markdown.ts";
import { toText } from "../report/text.ts";
import { parseAnswers } from "./answers.ts";
import type { CheckCommand } from "./args.ts";
import { chooseStyle } from "./color.ts";
import { couldNotRun, verdictExitCodes } from "./exit-code.ts";
import type { Deps, Io } from "./io.ts";
import { toolVersion } from "./version.ts";

/** How many reads the command line has under way at once. */
const concurrency = 3;

/** The token from the environment, or nothing. It comes from nowhere else, so it cannot show up in a command line. */
function tokenFrom(env: Io["env"]): string | undefined {
	const token = env.GITHUB_TOKEN?.trim();
	return token ? token : undefined;
}

/**
 * The transport of the command line. It refuses local and private addresses, for the first address
 * and for every redirect, so a link in a submission cannot send the check into the reader's own
 * network, and it sends the token to api.github.com only.
 */
function transportFor(token: string | undefined, deps: Deps): Transport {
	return (
		deps.transport ??
		nodeTransport({
			...(token ? { token } : {}),
			refuseHost: isNonPublicHost,
			...(deps.fetch ? { fetch: deps.fetch } : {}),
		})
	);
}

/** The answers file read and checked, or the sentence that says what is wrong with it. */
async function loadAnswers(
	path: string | undefined,
	io: Io,
): Promise<{ answers: Answers } | { message: string }> {
	if (path === undefined) return { answers: {} };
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

/** Why nothing could be checked, when the repository could not be read for a reason that is not about the project. */
function blockedReason(facts: Facts, hasToken: boolean): string | undefined {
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

function render(command: CheckCommand, report: Report, io: Io): string {
	switch (command.format) {
		case "json":
			return toJson(report);
		case "md":
			return `${toMarkdown(report)}\n## Review comment to paste\n\n${reviewComment(report)}`;
		case "comment":
			return reviewComment(report);
		case "text":
			return toText(report, chooseStyle(command.noColor, io));
	}
}

/** `shipshape check`: gather, run the rules, print the report in the chosen form, and exit with the code of the verdict. */
export async function runCheck(
	command: CheckCommand,
	io: Io,
	deps: Deps,
): Promise<number> {
	const loaded = await loadAnswers(command.answersPath, io);
	if ("message" in loaded) {
		io.err(`shipshape: ${loaded.message}\n`);
		return couldNotRun;
	}
	const token = tokenFrom(io.env);
	const submission: Submission = {
		codeUrl: command.codeUrl,
		playableUrl: command.playableUrl,
		...(command.screenshotUrl !== undefined
			? { screenshotUrl: command.screenshotUrl }
			: {}),
		...(command.description !== undefined
			? { description: command.description }
			: {}),
		...(command.types ? { types: command.types } : {}),
		...(command.previousSubmissionDate !== undefined
			? { previousSubmissionDate: command.previousSubmissionDate }
			: {}),
	};
	const { facts, report } = await checkSubmission(
		submission,
		transportFor(token, deps),
		{
			toolVersion,
			concurrency,
			hasToken: token !== undefined,
			answers: loaded.answers,
			...(deps.now ? { now: deps.now } : {}),
		},
	);
	const blocked = blockedReason(facts, token !== undefined);
	if (blocked) {
		io.err(`shipshape: the check could not run: ${blocked}\n`);
		return couldNotRun;
	}
	io.out(render(command, report, io));
	return verdictExitCodes[report.verdict];
}
