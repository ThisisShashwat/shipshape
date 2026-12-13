import type { Deps, Io } from "./io.ts";
import { run } from "./run.ts";

// An `Io` for the tests: what is printed is collected, and files live in a map, so nothing touches
// the machine. Paths are compared with forward slashes, so a test reads the same on every system.

export type RunResult = {
	code: number;
	out: string;
	err: string;
	/** Every file after the run, those the test gave and those the program wrote. */
	files: Record<string, string>;
	/** The folders the program made. */
	folders: string[];
};

export const fixedClock = () => new Date("2026-12-12T12:00:00Z");

const slash = (path: string) => path.replaceAll("\\", "/");

export async function runWith(
	argv: string[],
	more: {
		env?: Record<string, string | undefined>;
		color?: boolean;
		files?: Record<string, string>;
		deps?: Deps;
		/** The lines the person types when asked, in order; the input ends after the last. */
		typed?: string[];
		/** Every write of a file fails, as a full disk or a folder with no permission does. */
		failWrites?: boolean;
	} = {},
): Promise<RunResult> {
	const out: string[] = [];
	const err: string[] = [];
	const typed = [...(more.typed ?? [])];
	const files = new Map(
		Object.entries(more.files ?? {}).map(([path, text]) => [slash(path), text]),
	);
	const folders: string[] = [];
	const io: Io = {
		out: (text) => out.push(text),
		err: (text) => err.push(text),
		readFile: async (path) => {
			const text = files.get(slash(path));
			if (text === undefined) {
				throw new Error(`ENOENT: no such file, '${path}'`);
			}
			return text;
		},
		writeFile: async (path, text) => {
			if (more.failWrites) throw new Error(`EACCES: no permission, '${path}'`);
			files.set(slash(path), text);
		},
		appendFile: async (path, text) => {
			files.set(slash(path), (files.get(slash(path)) ?? "") + text);
		},
		makeFolder: async (path) => {
			folders.push(slash(path));
		},
		exists: async (path) => files.has(slash(path)),
		// The prompt is shown on standard error, as the real program does, so `err` reads as the terminal.
		ask: async (prompt) => {
			err.push(prompt);
			return typed.shift();
		},
		env: more.env ?? {},
		color: more.color ?? false,
	};
	const code = await run(argv, io, { now: fixedClock, ...more.deps });
	return {
		code,
		out: out.join(""),
		err: err.join(""),
		files: Object.fromEntries(files),
		folders,
	};
}
