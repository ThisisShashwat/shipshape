import { signal } from "@preact/signals";
import type { Transport } from "../fetch/transport.ts";
import { type Loaded, onceLoaded } from "../model/once-loaded.ts";
import type { ProgramPack } from "../model/program.ts";
import type { PackStore } from "./pack-store.ts";
import {
	builtInPrograms,
	type ProgramSource,
	programsReady,
} from "./programs.ts";
import type { QueueStore } from "./queue-store.ts";
import { createSettings } from "./settings.ts";
import {
	createPersistence,
	defaultSaved,
	exportSaved,
	importSaved,
	type KeyValueStore,
} from "./storage.ts";
import { createCheckStore } from "./store.ts";

/** The queue's code (it reads the CSV and runs the batch), fetched when a queue is first needed. */
const queueCode = onceLoaded(() => import("./queue-store.ts"));

/** The code that keeps and checks the person's own program packs, fetched when a pack is first needed. */
const packCode = onceLoaded(() => import("./pack-store.ts"));

/**
 * A store made from a file of code, once, when it is first asked for. Asking again gives the same
 * store; a store not asked for yet is not there to be touched (`loaded` says so).
 */
function madeFrom<Code, Store>(
	code: Loaded<Code>,
	make: (code: Code) => Store,
): Loaded<Store> {
	let store: Store | undefined;
	return {
		async load() {
			const loaded = await code.load();
			store ??= make(loaded);
			return store;
		},
		loaded: () => store,
	};
}

export type AppOptions = {
	/** Where things are kept between visits. Default: nowhere. */
	storage?: KeyValueStore | undefined;
	/** Builds the transport. It is given a function that returns the GitHub token to send, asked for at each request. */
	transport: (token: () => string | undefined) => Transport;
	now?: () => Date;
};

/**
 * Everything the app holds: the settings, the check store and the storage under them, made once per
 * app and once per test. Components take this and nothing else, so no state lives in a module.
 */
export function createApp(options: AppOptions) {
	const persistence = createPersistence(options.storage);
	const saved = persistence.load();
	const settings = createSettings(persistence, saved);
	const transport = options.transport(() => settings.token.value || undefined);
	const clock = options.now ? { now: options.now } : {};
	/** The person's own program packs: empty until the pack store has loaded and read what was kept. */
	const customPacks = signal<readonly ProgramPack[]>([]);
	/** The pack store, made when a pack is first needed. What is read is read at that moment, so a visit that cleared everything does not bring old packs back. */
	const packs: Loaded<PackStore> = madeFrom(packCode, (code) =>
		code.createPackStore({
			persistence,
			raw: persistence.load().packs,
			packs: customPacks,
		}),
	);
	/** Where a chosen program's pack comes from: the built-in ones, then the person's own (their ids never clash, see `PackStore.save`). */
	const programs: ProgramSource = {
		async load(id) {
			const builtIn = await builtInPrograms.load(id);
			if (builtIn || id === "") return builtIn;
			await packs.load();
			return customPacks.value.find((pack) => pack.id === id);
		},
		loaded(id) {
			return (
				builtInPrograms.loaded(id) ??
				(programsReady() && id !== ""
					? customPacks.value.find((pack) => pack.id === id)
					: undefined)
			);
		},
	};
	const check = createCheckStore(transport, {
		persistence,
		saved,
		program: settings.program,
		programs,
		...clock,
	});
	/** The queue, made when the Queue page is first opened: its code is a file of its own. Read when made, not at the start: a visit that cleared everything must not bring the old rows back. */
	const queue: Loaded<QueueStore> = madeFrom(queueCode, (code) =>
		code.createQueueStore(transport, {
			persistence,
			saved: persistence.load().queue,
			answers: check.answers,
			check,
			program: settings.program,
			programs,
			...clock,
		}),
	);

	return {
		settings,
		/** The app's clock: what a page says of a day (a program's end date) is told by this and never by the machine's own. */
		now: options.now ?? (() => new Date()),
		check,
		queue,
		packs,
		customPacks,
		/** Whether packs were kept from an earlier visit: they are loaded at the start only then, so a visitor with none fetches nothing for them. */
		hasSavedPacks: saved.packs.length > 0,
		/** The theme and the answers as a file's text: never the token or the form. */
		exportData(): string {
			return exportSaved({
				...defaultSaved,
				theme: settings.theme.value,
				answers: check.answers.value,
			});
		},
		/** Take in an exported file. Gives how many projects' answers it held, or undefined when the text is not an export. */
		importData(text: string): { projects: number } | undefined {
			const imported = importSaved(text);
			if (!imported) return undefined;
			settings.setTheme(imported.theme);
			check.importAnswers(imported.answers);
			return { projects: Object.keys(imported.answers).length };
		},
		/** Forget everything kept, here and in storage. */
		clearEverything(): void {
			queue.loaded()?.clear();
			packs.loaded()?.clear();
			persistence.clear();
			settings.reset();
			check.reset();
		},
	};
}

export type AppState = ReturnType<typeof createApp>;
