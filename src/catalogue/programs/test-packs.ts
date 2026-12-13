// For tests only: a built-in pack as a person would write it, under an id of their own. Synthetic
// (the rules are the built-in ones, only the ids differ), so the results of the copy and of the
// original can be compared rule by rule.
import type { ProgramPack } from "../../model/program.ts";
import { programById } from "./index.ts";

/** A built-in pack by its id: a test names the pack it means, not its place in the list. */
export function packOf(id: string): ProgramPack {
	const pack = programById.get(id);
	if (!pack) throw new Error(`no built-in pack ${id}`);
	return pack;
}

/** The pack under the id `my<id>`, its rules numbered to match. */
export function ownCopy(pack: ProgramPack): ProgramPack {
	const id = `my${pack.id}`;
	return {
		...pack,
		id,
		rules: pack.rules.map((rule, index) => ({
			...rule,
			id: `PROG-${id.toUpperCase()}-${index + 1}`,
		})),
	};
}
