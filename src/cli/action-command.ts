import { webAppUrl } from "../catalogue/web-app.ts";
import { checkSubmission } from "../engine/check.ts";
import type { Report } from "../model/report.ts";
import type { Submission } from "../model/submission.ts";
import { formLink } from "../report/form-link.ts";
import { everyResult } from "../report/rule-info.ts";
import { tally } from "../report/status-label.ts";
import { toText } from "../report/text.ts";
import { parseProgram, parseTypes } from "./args.ts";
import {
	blockedReason,
	concurrency,
	markdownWithComment,
	resolveProgram,
	tokenFrom,
	transportFor,
} from "./common.ts";
import { couldNotRun, verdictExitCodes } from "./exit-code.ts";
import type { Deps, Io } from "./io.ts";
import { toolVersion } from "./version.ts";

/**
 * The environment variables a job gives the command, one for each input of `action.yml` (the
 * action's step passes each input in through one of these, and a test keeps the two in step).
 */
export const actionInputs = {
	playableUrl: "INPUT_PLAYABLE_URL",
	screenshotUrl: "INPUT_SCREENSHOT_URL",
	description: "INPUT_DESCRIPTION",
	types: "INPUT_TYPES",
	program: "INPUT_PROGRAM",
	programFile: "INPUT_PROGRAM_FILE",
	failOn: "INPUT_FAIL_ON",
} as const;

/** When the job fails: when a required rule is not met, when any rule is not met or warns, or never. */
export const failOnValues = ["required", "warnings", "never"] as const;
type FailOn = (typeof failOnValues)[number];

type Settings = {
	submission: Submission;
	program?: string;
	programFile?: string;
	failOn: FailOn;
};

/** The submission and the choices of the job, from its environment, or the sentence that says what is wrong. */
function readSettings(env: Io["env"]): Settings | { message: string } {
	const text = (name: string) => env[name]?.trim() ?? "";
	const repository = text("GITHUB_REPOSITORY");
	if (!/^[\w.-]+\/[\w.-]+$/.test(repository)) {
		return {
			message:
				"shipshape action runs inside a GitHub Actions job, and GITHUB_REPOSITORY (owner/name) is not set.",
		};
	}
	const server = text("GITHUB_SERVER_URL");
	if (server !== "" && server !== "https://github.com") {
		return {
			message: `shipshape reads repositories on github.com only, and this job runs on ${server}.`,
		};
	}
	const failOn = (text(actionInputs.failOn) || "required").toLowerCase();
	if (!(failOnValues as readonly string[]).includes(failOn)) {
		return {
			message: `fail-on takes ${failOnValues.join(", ")}, and got '${failOn}'.`,
		};
	}
	const types = parseTypes([text(actionInputs.types)]);
	if ("message" in types) return { message: types.message };
	const programFile = text(actionInputs.programFile);
	if (programFile !== "" && text(actionInputs.program) !== "") {
		return { message: "Choose one of program and program-file, not both." };
	}
	const program = parseProgram(text(actionInputs.program) || undefined);
	if ("message" in program) return { message: program.message };
	const screenshotUrl = text(actionInputs.screenshotUrl);
	const description = text(actionInputs.description);
	return {
		submission: {
			codeUrl: `https://github.com/${repository}`,
			playableUrl: text(actionInputs.playableUrl),
			...(screenshotUrl === "" ? {} : { screenshotUrl }),
			...(description === "" ? {} : { description }),
			...(types.types.length > 0 ? { types: types.types } : {}),
		},
		...program,
		...(programFile === "" ? {} : { programFile }),
		failOn: failOn as FailOn,
	};
}

/** What fails the job, as the exit status the verdict has (1 or 2), or 0. A warning alone fails it only for `warnings`. */
function failure(report: Report, failOn: FailOn): number {
	if (failOn === "never") return 0;
	const code = verdictExitCodes[report.verdict];
	if (report.verdict === "needs-changes" || report.verdict === "not-eligible") {
		return code;
	}
	const warned = everyResult(report).some((result) => result.status === "warn");
	return failOn === "warnings" && warned
		? verdictExitCodes["needs-changes"]
		: 0;
}

/** `name=value` lines for the file a step writes its outputs to. The values are words and numbers, never text from the project. */
function outputLines(report: Report): string {
	const counts = tally(everyResult(report));
	return [
		`verdict=${report.verdict}`,
		`failed=${counts.failed}`,
		`warnings=${counts.warnings}`,
		`waiting=${counts.waiting}`,
	]
		.map((line) => `${line}\n`)
		.join("");
}

/** The line that opens the job summary: a link to the web app with the form filled in, where the questions that wait for a person can be answered. */
function openInWebApp(submission: Submission): string {
	return `[Open this project in the web app](${formLink(submission, webAppUrl)}) to check it again and answer the questions that wait for a person.`;
}

/**
 * `shipshape action`: the check of the repository a GitHub Actions job runs in, with the settings in
 * the job's environment. It prints the readable report to the log, adds a link to the web app, the
 * full Markdown report and the review comment to the job summary, sets the `verdict` output (and the counts), and fails the
 * job as `fail-on` says: exit 1 or 2 for a verdict that needs changes or is not eligible, 0 when
 * the project is ready or the verdict waits for a person, 4 when the check could not run.
 * The job's own token is the only credential, and the only network is what a check uses.
 */
export async function runAction(io: Io, deps: Deps): Promise<number> {
	const settings = readSettings(io.env);
	if ("message" in settings) {
		io.err(`shipshape: ${settings.message}\n`);
		return couldNotRun;
	}
	const chosen = await resolveProgram(settings, io);
	if ("message" in chosen) {
		io.err(`shipshape: ${chosen.message}\n`);
		return couldNotRun;
	}
	const token = tokenFrom(io.env);
	const { facts, report } = await checkSubmission(
		settings.submission,
		transportFor(token, deps),
		{
			toolVersion,
			concurrency,
			hasToken: token !== undefined,
			...chosen,
			...(deps.now ? { now: deps.now } : {}),
		},
	);
	const blocked = blockedReason(facts, token !== undefined);
	if (blocked) {
		io.err(`shipshape: the check could not run: ${blocked}\n`);
		return couldNotRun;
	}
	io.out(toText(report));
	const summary = io.env.GITHUB_STEP_SUMMARY;
	if (summary) {
		await io.appendFile(
			summary,
			`${openInWebApp(settings.submission)}\n\n${markdownWithComment(report)}\n`,
		);
	}
	const outputs = io.env.GITHUB_OUTPUT;
	if (outputs) await io.appendFile(outputs, outputLines(report));
	const code = failure(report, settings.failOn);
	if (code !== 0) {
		io.out(
			`::error title=shipshape::The verdict is ${report.verdict}, so this job fails (fail-on is ${settings.failOn}).\n`,
		);
	}
	return code;
}
