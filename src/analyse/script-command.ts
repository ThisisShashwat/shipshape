/** An interpreter, the script it runs, and at least one more word: a flag or an argument. */
const scriptRun =
	/^(?:(?:python3?|py)(?:\s+-\d(?:\.\d+)?)?|uv\s+run(?:\s+python3?)?|node|ruby)\s+(\S+\.(?:py|js|mjs|cjs|rb))\s+\S/i;

/** Scripts that set a project up or start a server: what they are given is not a command line tool's input. */
const notTools =
	/(?:^|\/)(?:setup|manage|app|server|wsgi|asgi|conftest)\.(?:py|js|mjs|cjs|rb)$/;

/** Folders of scripts that show a project in use or test it, which a README runs without being the project's own command. */
const showFolders = /^(?:examples?|samples?|tests?|docs?)\//;

/** The path a command names for its script, the way the tree lists it: lower case, forward slashes, no `./`. */
function scriptPath(command: string): string | undefined {
	const script = scriptRun.exec(command.trim())?.[1];
	return script?.replace(/\\/g, "/").replace(/^\.\//, "").toLowerCase();
}

/**
 * Does the README run a script of the repository and give it a flag or an argument
 * (`python3 tool.py <repo> --budget 100k`)? That is how a command line tool with no package
 * around it is used. `python -m pkg` is not one (no script), nor is a command for a script that
 * the tree does not hold, a server or set-up script, or one in an examples or tests folder.
 * `paths` are the tree's paths in lower case.
 */
export function runsOwnScript(
	commands: readonly string[],
	paths: readonly string[],
): boolean {
	const files = new Set(paths);
	return commands
		.flatMap((line) => line.split(/&&|\|\||;/))
		.map(scriptPath)
		.some(
			(path) =>
				path !== undefined &&
				files.has(path) &&
				!notTools.test(path) &&
				!showFolders.test(path),
		);
}
