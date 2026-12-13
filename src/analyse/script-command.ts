/**
 * An interpreter, the script it runs, and at least one more word: a flag or an argument. A
 * trailing comment (`# check prices once`), a redirect or a pipe is not an argument; a placeholder
 * (`<repo>`) is.
 */
const scriptRun =
	/^(?:(?:python3?|py)(?:\s+-\d(?:\.\d+)?)?|uv\s+run(?:\s+python3?)?|node|ruby)\s+(\S+\.(?:py|js|mjs|cjs|rb))\s+(?![#>|&]|\d>|<\s)\S/i;

/** Scripts that set a project up or start a server: what they are given is not a command line tool's input. */
const notTools = /^(?:setup|manage|app|server|wsgi|asgi|conftest)\./;

/** The path a command names for its script, the way the tree lists it: lower case, forward slashes, no `./`. */
function scriptPath(command: string): string | undefined {
	const script = scriptRun.exec(command.trim())?.[1];
	return script?.replace(/\\/g, "/").replace(/^\.\//, "").toLowerCase();
}

/**
 * Does the README run a script at the top of the repository and give it a flag or an argument
 * (`python3 tool.py <repo> --budget 100k`)? That is how a command line tool with no package
 * around it is used: its one file sits at the top. `python -m pkg` is not one (no script), nor is
 * a command for a script that the tree does not hold, a server or set-up script, or a script in a
 * folder (`scripts/download_data.py` is a helper of a project, an example or a test).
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
				!path.includes("/") &&
				files.has(path) &&
				!notTools.test(path),
		);
}
