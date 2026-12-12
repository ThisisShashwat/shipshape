import type { Transport } from "../fetch/transport.ts";
import { createQueueStore } from "./queue-store.ts";
import { createSettings } from "./settings.ts";
import {
	createPersistence,
	defaultSaved,
	exportSaved,
	importSaved,
	type KeyValueStore,
} from "./storage.ts";
import { createCheckStore } from "./store.ts";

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
	const check = createCheckStore(transport, {
		persistence,
		saved,
		program: settings.program,
		...clock,
	});
	const queue = createQueueStore(transport, {
		persistence,
		saved: saved.queue,
		answers: check.answers,
		check,
		program: settings.program,
		...clock,
	});

	return {
		settings,
		check,
		queue,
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
			queue.clear();
			persistence.clear();
			settings.reset();
			check.reset();
		},
	};
}

export type AppState = ReturnType<typeof createApp>;
