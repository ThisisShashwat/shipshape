import { checkSubmission } from "../engine/check.ts";
import { buildReport, type ReportOptions } from "../engine/report.ts";
import type { Answers } from "../engine/run.ts";
import { readmeSkeleton } from "../engine/skeleton.ts";
import type { Facts } from "../model/facts.ts";
import type { Report } from "../model/report.ts";
import type { Submission } from "../model/submission.ts";
import { answersFile } from "../report/answers-file.ts";
import { reviewComment } from "../report/comment.ts";
import { toJson } from "../report/json.ts";
import { everyResult } from "../report/rule-info.ts";
import { compareChecks, sinceText } from "../report/since.ts";
import { snapshotOf } from "../report/snapshot.ts";
import { toText } from "../report/text.ts";
import type { CheckCommand } from "./args.ts";
import { askQuestions } from "./ask.ts";
import { chooseStyle } from "./color.ts";
import {
	blockedReason,
	concurrency,
	loadAnswers,
	markdownWithComment,
	resolveProgram,
	tokenFrom,
	transportFor,
} from "./common.ts";
import { loadEarlier } from "./compare.ts";
import { couldNotRun, verdictExitCodes } from "./exit-code.ts";
import type { Deps, Io } from "./io.ts";
import { toolVersion } from "./version.ts";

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
		case "readme":
			// The starting README is made from the facts, which `runCheck` has: it prints it itself.
			return "";
	}
}

/** Keep the answers in the `--answers` file, or say how to keep them when there is none. A file that cannot be written is said, and the report still comes. */
async function keepAnswers(
	path: string | undefined,
	answers: Answers,
	io: Io,
): Promise<void> {
	if (path === undefined) {
		io.err(
			"These answers are not saved. Add --answers <file.json> to keep them for the next check.\n\n",
		);
		return;
	}
	try {
		await io.writeFile(path, answersFile(answers));
		io.err(`Your answers are saved in ${path}.\n\n`);
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error);
		io.err(
			`shipshape: the answers could not be saved in ${path}: ${reason}\n\n`,
		);
	}
}

/**
 * `--ask`: put the questions that wait to the person, then report again with the answers (no new
 * request: the facts are those of the check) and keep the answers when there are any.
 */
async function askAndReport(
	command: CheckCommand,
	facts: Facts,
	report: Report,
	known: Answers,
	options: ReportOptions,
	io: Io,
): Promise<Report> {
	const given = await askQuestions(
		everyResult(report),
		io,
		chooseStyle(command.noColor, io),
	);
	if (Object.keys(given).length === 0) return report;
	const answers = { ...known, ...given };
	await keepAnswers(command.answersPath, answers, io);
	return buildReport(facts, answers, options);
}

/** `shipshape check`: gather, run the rules, print the report in the chosen form, and exit with the code of the verdict. */
export async function runCheck(
	command: CheckCommand,
	io: Io,
	deps: Deps,
): Promise<number> {
	const chosen = await resolveProgram(command, io);
	if ("message" in chosen) {
		io.err(`shipshape: ${chosen.message}\n`);
		return couldNotRun;
	}
	const loaded = await loadAnswers(
		command.answersPath,
		io,
		command.ask === true,
		chosen.program,
	);
	if ("message" in loaded) {
		io.err(`shipshape: ${loaded.message}\n`);
		return couldNotRun;
	}
	const earlier =
		command.comparePath === undefined
			? undefined
			: await loadEarlier(command.comparePath, command.codeUrl, io);
	if (earlier && "message" in earlier) {
		io.err(`shipshape: ${earlier.message}\n`);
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
	const reportOptions: ReportOptions = {
		toolVersion,
		...chosen,
		...(deps.now ? { now: deps.now } : {}),
	};
	const { facts, report } = await checkSubmission(
		submission,
		transportFor(token, deps),
		{
			...reportOptions,
			concurrency,
			hasToken: token !== undefined,
			answers: loaded.answers,
		},
	);
	const blocked = blockedReason(facts, token !== undefined);
	if (blocked) {
		io.err(`shipshape: the check could not run: ${blocked}\n`);
		return couldNotRun;
	}
	if (command.format === "readme") {
		const skeleton = await readmeSkeleton(facts, report.results);
		if (skeleton === undefined) {
			io.err(
				"shipshape: no README rule failed or warned, so there is no starting README to print.\n",
			);
		} else {
			io.out(skeleton);
		}
		return verdictExitCodes[report.verdict];
	}
	const final = command.ask
		? await askAndReport(
				command,
				facts,
				report,
				loaded.answers,
				reportOptions,
				io,
			)
		: report;
	if (earlier) {
		io.err(sinceText(compareChecks(earlier.snapshot, snapshotOf(final))));
	}
	io.out(render(command, final, io));
	return verdictExitCodes[final.verdict];
}
