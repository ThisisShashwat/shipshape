import {
	access,
	appendFile,
	mkdir,
	readFile,
	writeFile,
} from "node:fs/promises";
import { createInterface } from "node:readline";
import type { Io } from "./io.ts";
import { run } from "./run.ts";

// The lines the person types, read when a command asks for them (`--ask`). The input is opened on
// the first question and closed when the command is done, so a terminal does not keep the program alive.
let typed: AsyncIterator<string> | undefined;
let reader: ReturnType<typeof createInterface> | undefined;

async function ask(prompt: string): Promise<string | undefined> {
	if (typed === undefined) {
		reader = createInterface({ input: process.stdin });
		typed = reader[Symbol.asyncIterator]();
	}
	process.stderr.write(prompt);
	const line = await typed.next();
	return line.done ? undefined : line.value;
}

const io: Io = {
	out: (text) => process.stdout.write(text),
	err: (text) => process.stderr.write(text),
	readFile: (path) => readFile(path, "utf8"),
	writeFile: (path, text) => writeFile(path, text, "utf8"),
	appendFile: (path, text) => appendFile(path, text, "utf8"),
	makeFolder: async (path) => {
		await mkdir(path, { recursive: true });
	},
	exists: (path) =>
		access(path).then(
			() => true,
			() => false,
		),
	ask,
	env: process.env,
	color: process.stdout.isTTY === true,
};

// A reader that closes the pipe early (`shipshape check ... | head`) is not an error of ours.
process.stdout.on("error", (error: NodeJS.ErrnoException) => {
	if (error.code !== "EPIPE") throw error;
});

process.exitCode = await run(process.argv.slice(2), io);
reader?.close();
