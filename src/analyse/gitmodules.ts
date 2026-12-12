/** One `[submodule "name"]` block of a `.gitmodules` file. */
export type GitmodulesEntry = { name: string; path?: string; url?: string };

const section = /^\[\s*submodule\s+"(.*)"\s*\]$/i;
const setting = /^([A-Za-z][\w-]*)\s*=\s*(.*)$/;

/** Read the submodules a `.gitmodules` file lists. Comments (`#`, `;`) and other sections are skipped. */
export function parseGitmodules(text: string): GitmodulesEntry[] {
	const entries: GitmodulesEntry[] = [];
	let current: GitmodulesEntry | undefined;
	for (const raw of text.split(/\r?\n/)) {
		const line = raw.trim();
		if (line === "" || line.startsWith("#") || line.startsWith(";")) continue;
		const start = section.exec(line);
		if (start) {
			current = { name: start[1] ?? "" };
			entries.push(current);
			continue;
		}
		if (line.startsWith("[")) {
			current = undefined;
			continue;
		}
		const pair = current ? setting.exec(line) : null;
		if (current && pair) {
			const key = (pair[1] ?? "").toLowerCase();
			const value = (pair[2] ?? "").trim();
			if (key === "path") current.path = value;
			if (key === "url") current.url = value;
		}
	}
	return entries;
}
