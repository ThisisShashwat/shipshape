import { rules } from "../catalogue/index.ts";
import { rulesToJson, rulesToText } from "../report/rules-list.ts";
import type { RulesCommand } from "./args.ts";
import { chooseStyle } from "./color.ts";
import type { Io } from "./io.ts";

/** `shipshape rules`: every rule that is checked, readably or as JSON. */
export function runRules(command: RulesCommand, io: Io): number {
	io.out(
		command.format === "json"
			? rulesToJson(rules)
			: rulesToText(rules, chooseStyle(command.noColor, io)),
	);
	return 0;
}
