import type * as Modules from "./engine-modules.ts";

/** What the engine offers the pages: `checkSubmission`, `buildReport` and `runBatch`. */
export type Engine = typeof Modules;

/** The code of the checks could not be fetched: the person is offline, or the site changed since the page was opened. */
export class EngineLoadError extends Error {
	constructor(cause: unknown) {
		super("The code of the checks could not be loaded", { cause });
	}
}

/**
 * Loads a second file once and remembers it (the engine, or the program packs). A load that fails is
 * forgotten and reported as an `EngineLoadError`, so the next ask tries again (a person who was
 * offline when the page opened can check once back online).
 */
export function onceLoaded<T = Engine>(load: () => Promise<T>) {
	let loaded: T | undefined;
	let loading: Promise<T> | undefined;
	return {
		load(): Promise<T> {
			loading ??= load().then(
				(module) => {
					loaded = module;
					return module;
				},
				(error: unknown) => {
					loading = undefined;
					throw new EngineLoadError(error);
				},
			);
			return loading;
		},
		/** The module if it has been loaded. */
		loaded(): T | undefined {
			return loaded;
		},
	};
}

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
