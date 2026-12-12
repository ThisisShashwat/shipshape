import { whyText } from "../catalogue/why-text.ts";
import { checkSubmission } from "../engine/check.ts";
import type { Facts } from "../model/facts.ts";
import type { Report } from "../model/report.ts";
import type { Submission } from "../model/submission.ts";
import { reviewComment } from "../report/comment.ts";
import { toJson } from "../report/json.ts";
import { toText } from "../report/text.ts";
import type { CheckCommand } from "./args.ts";
import { chooseStyle } from "./color.ts";
import {
	concurrency,
	loadAnswers,
	markdownWithComment,
	programOption,
	tokenFrom,
	transportFor,
} from "./common.ts";
import { couldNotRun, verdictExitCodes } from "./exit-code.ts";
import type { Deps, Io } from "./io.ts";
import { toolVersion } from "./version.ts";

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
			return markdownWithComment(report);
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
			...programOption(command.program),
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
