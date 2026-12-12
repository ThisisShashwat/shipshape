import { runAction } from "./action-command.ts";
import { parseCommandLine } from "./args.ts";
import { runBatchCommand } from "./batch-command.ts";
import { runCheck } from "./check-command.ts";
import { couldNotRun } from "./exit-code.ts";
import { helpText } from "./help.ts";
import type { Deps, Io } from "./io.ts";
import { runPrograms } from "./programs-command.ts";
import { runRules } from "./rules-command.ts";
import { versionLine } from "./version.ts";

function fail(io: Io, message: string, hint: string): number {
	io.err(`shipshape: ${message}\n${hint}`);
	return couldNotRun;
}

/**
 * The whole command line: read the arguments, run the command, and return the exit status. Nothing
 * here touches the machine except through `io` and `deps`, so a test runs it with its own.
 * A mistake in the command, or a failure nobody foresaw, is said on stderr and is exit status 4.
 */
export async function run(
	argv: readonly string[],
	io: Io,
	deps: Deps = {},
): Promise<number> {
	const parsed = parseCommandLine(argv);
	if (!parsed.ok) {
		return fail(
			io,
			parsed.message,
			"Run shipshape --help for how to use it.\n",
		);
	}
	const { command } = parsed;
	try {
		switch (command.command) {
			case "help":
				io.out(helpText());
				return 0;
			case "version":
				io.out(`${versionLine()}\n`);
				return 0;
			case "rules":
				return runRules(command, io);
			case "programs":
				return runPrograms(command, io);
			case "action":
				return await runAction(io, deps);
			case "check":
				return await runCheck(command, io, deps);
			case "batch":
				return await runBatchCommand(command, io, deps);
		}
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error);
		return fail(
			io,
			`something went wrong that should not have: ${reason}`,
			"Please report it with the command you ran.\n",
		);
	}
}
