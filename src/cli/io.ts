import type { Transport } from "../fetch/transport.ts";

/** Everything the command line takes from the machine it runs on, so a test can supply its own. */
export type Io = {
	out(text: string): void;
	err(text: string): void;
	readFile(path: string): Promise<string>;
	/** Writes a file; the folder is there already (see `makeFolder`). */
	writeFile(path: string, text: string): Promise<void>;
	/** Adds text to the end of a file, making it if it is not there: the files a GitHub Actions job shares between its steps hold what other steps wrote. */
	appendFile(path: string, text: string): Promise<void>;
	/** Makes a folder, and the folders above it that are missing. A folder that is there is left as it is. */
	makeFolder(path: string): Promise<void>;
	exists(path: string): Promise<boolean>;
	/** Shows `prompt` on standard error and reads one line the person types; nothing when the input has ended. */
	ask(prompt: string): Promise<string | undefined>;
	env: Readonly<Record<string, string | undefined>>;
	/** Whether the output is a terminal that shows colour. */
	color: boolean;
};

/** What the tests replace: the network, and the clock. The real program passes nothing. */
export type Deps = {
	/** Answers every request in place of the network: the recorded fixtures. */
	transport?: Transport;
	/** Replaces the global `fetch` under the Node transport, to watch what is sent where. */
	fetch?: typeof fetch;
	now?: () => Date;
};
