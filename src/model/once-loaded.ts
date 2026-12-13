/** The code of the checks could not be fetched: the person is offline, or the site changed since the page was opened. */
export class EngineLoadError extends Error {
	constructor(cause: unknown) {
		super("The code of the checks could not be loaded", { cause });
	}
}

/** A file of code that is fetched once, when first asked for. */
export type Loaded<T> = {
	load(): Promise<T>;
	/** The module if it has been loaded. */
	loaded(): T | undefined;
};

/**
 * Loads a file of code once and remembers it (the engine, the checks of a kind of project, the
 * program packs, or the clients of the code hosts other than GitHub). A load that fails is forgotten and reported as an `EngineLoadError`, so the next
 * ask tries again (a person who was offline when the page opened can check once back online).
 */
export function onceLoaded<T>(load: () => Promise<T>): Loaded<T> {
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
		loaded(): T | undefined {
			return loaded;
		},
	};
}
