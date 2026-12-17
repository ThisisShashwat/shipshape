import { EngineLoadError, onceLoaded } from "../model/once-loaded.ts";
import type * as Modules from "./engine-modules.ts";

/** What the engine offers the pages: `checkSubmission`, `buildReport`, `runBatch`, `lacksProgramFacts`, `readmeSkeleton` and `readmeSkeletonWanted`. */
export type Engine = typeof Modules;

export { EngineLoadError, onceLoaded };

const engine = onceLoaded(() => import("./engine-modules.ts"));

/**
 * Load the engine, once. It starts as soon as the form has shown (see `main.tsx`) and is awaited by
 * the first check, so a person on a slow network can type while the code arrives.
 */
export const loadEngine = engine.load;

/**
 * The engine, for code that runs only on the result of a check (new answers applied to the facts of
 * a finished check). Such a result exists only after `loadEngine` finished, so this cannot be early.
 */
export function loadedEngine(): Engine {
	const ready = engine.loaded();
	if (!ready) throw new Error("The engine has not been loaded yet");
	return ready;
}
