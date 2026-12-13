import type { Answer } from "../model/outcome.ts";

/**
 * The answers to the assisted questions as the file that `check --answers` reads: a JSON object that
 * maps a rule id to `yes`, `no`, `unsure` or `na`, in the order of the ids, so a file kept under
 * version control changes by the lines that changed. The command line writes it after `--ask` and the
 * web app offers it for download.
 */
export function answersFile(answers: Readonly<Record<string, Answer>>): string {
	const sorted = Object.fromEntries(
		Object.entries(answers).sort(([a], [b]) => a.localeCompare(b)),
	);
	return `${JSON.stringify(sorted, null, 2)}\n`;
}
