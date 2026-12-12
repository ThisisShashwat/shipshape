import { programs } from "../catalogue/programs/index.ts";
import { programsToJson, programsToText } from "../report/programs-list.ts";
import type { ProgramsCommand } from "./args.ts";
import { chooseStyle } from "./color.ts";
import type { Io } from "./io.ts";

/** `shipshape programs`: the programs that have rules of their own, readably or as JSON. */
export function runPrograms(command: ProgramsCommand, io: Io): number {
	io.out(
		command.format === "json"
			? programsToJson(programs)
			: programsToText(programs, chooseStyle(command.noColor, io)),
	);
	return 0;
}
