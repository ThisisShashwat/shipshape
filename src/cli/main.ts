import { readFile } from "node:fs/promises";
import type { Io } from "./io.ts";
import { run } from "./run.ts";

const io: Io = {
	out: (text) => process.stdout.write(text),
	err: (text) => process.stderr.write(text),
	readFile: (path) => readFile(path, "utf8"),
	env: process.env,
	color: process.stdout.isTTY === true,
};

// A reader that closes the pipe early (`shipshape check ... | head`) is not an error of ours.
process.stdout.on("error", (error: NodeJS.ErrnoException) => {
	if (error.code !== "EPIPE") throw error;
});

process.exitCode = await run(process.argv.slice(2), io);
