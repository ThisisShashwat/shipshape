import { useEffect, useState } from "preact/hooks";
import type { ProgramPack } from "../model/program.ts";
import { loadEngine, onceLoaded } from "./engine.ts";
import type * as Modules from "./program-modules.ts";

type ProgramModules = typeof Modules;

// The rules of the programs and the code that judges them are two files, and a pack counts as loaded
// only when both are: a report is built from a loaded pack (a program chosen after a check judges
// the facts again with no fetch), and that needs the code at once.
const packs = onceLoaded<ProgramModules>(async () => {
	const [modules] = await Promise.all([
		import("./program-modules.ts"),
		loadEngine().then((engine) => engine.loadProgramEvaluator()),
	]);
	return modules;
});

/**
 * Load the programs' rules, once. They start loading with the page and are awaited by a check that
 * names a program; a load that fails is an `EngineLoadError`, so the check says it could not run
 * instead of running without the program.
 */
export const loadPrograms = packs.load;

/** The pack of a program, loading the file if it has not been. Nothing for an id no pack has, or for no program (an empty id). */
export async function loadProgram(
	id: string,
): Promise<ProgramPack | undefined> {
	if (id === "") return undefined;
	return (await packs.load()).programById.get(id);
}

/** The pack of a program when the file has already been loaded: for code that runs on a finished check, which can only follow a load. */
export function loadedProgram(id: string): ProgramPack | undefined {
	return id === "" ? undefined : packs.loaded()?.programById.get(id);
}

/**
 * Where the pack of a chosen program comes from. The built-in packs are one source; the app adds the
 * person's own packs to it (`app-state.ts`), so the stores that judge a check ask this and not the
 * built-in functions, and a pack someone made is checked exactly as a built-in one is.
 */
export type ProgramSource = {
	/** The pack, fetching what is needed first; nothing for an id no pack has, or for none. */
	load(id: string): Promise<ProgramPack | undefined>;
	/** The pack when everything it needs has already arrived. */
	loaded(id: string): ProgramPack | undefined;
};

export const builtInPrograms: ProgramSource = {
	load: loadProgram,
	loaded: loadedProgram,
};

/** Whether the file of the programs and the code that judges them have both arrived: a pack of the person's own can be judged only then. */
export const programsReady = (): boolean => packs.loaded() !== undefined;

/** The programs there are, once the file has loaded: an empty list until then, and if it could not be loaded. */
export function usePrograms(): readonly ProgramPack[] {
	const [programs, setPrograms] = useState<readonly ProgramPack[]>(
		() => packs.loaded()?.programs ?? [],
	);
	useEffect(() => {
		let current = true;
		packs.load().then(
			(loaded) => {
				if (current) setPrograms(loaded.programs);
			},
			() => {},
		);
		return () => {
			current = false;
		};
	}, []);
	return programs;
}
