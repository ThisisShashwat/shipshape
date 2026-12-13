import {
	dependencyDeclarations,
	genericPrograms,
	notRunCommands,
	runCommands,
	setupCommands,
	shellLanguages,
	strictRunCommands,
} from "../catalogue/readme-words.ts";
import type { InlineCommands, ReadmeCodeBlock } from "../model/readme.ts";

const prompt = /^(?:\$|>|%|PS\s[^>]*>|PS>)\s*/;
const comment = /^(?:#|\/\/|REM\s|::)/i;
const assignments = /^(?:[A-Za-z_][A-Za-z0-9_]*=\S*\s+)+/;
const maxCommands = 10;

/** The lines of a code block that are commands: prompts removed, comments and blank lines dropped. */
function commandLines(text: string): string[] {
	return text
		.split(/\r?\n/)
		.map((line) => line.trim().replace(prompt, "").trim())
		.filter((line) => line !== "" && !comment.test(line));
}

/** `corepack pnpm install` runs `pnpm install`: the package manager is what the command is. */
const viaCorepack = /^corepack\s+(?=(?:npm|pnpm|yarn)\b)/;

/**
 * PowerShell's call operator runs a program given by a quoted path: `& ".\.venv\Scripts\python.exe"
 * -m pip install x` is `.\.venv\Scripts\python.exe -m pip install x`. A path with a space in it is
 * left as it is.
 */
const callOperator = /^&\s+(?:"([^"\s]+)"|'([^'\s]+)'|(?=\S))/;

/** A command without a leading `NAME=value` setting, `corepack` or PowerShell call operator. */
const bareOf = (command: string): string =>
	command
		.replace(assignments, "")
		.replace(viaCorepack, "")
		.replace(
			callOperator,
			(_all, double?: string, single?: string) => double ?? single ?? "",
		);

/** `sudo` and the flags of `sudo -E` that give the command its environment. */
const sudo = /^sudo\s+(?:-[EH]\s+)*/;

/**
 * One command, without a leading `NAME=value` setting: does it start the project? A command run
 * with `sudo` counts only when it names a known program (`sudo docker run ...`): `sudo tee -a
 * file` and `sudo usermod -aG docker me` are not a program given a flag.
 */
function startsProject(command: string): boolean {
	const bare = bareOf(command);
	const plain = bare.replace(sudo, "");
	if (notRunCommands.some((pattern) => pattern.test(plain))) return false;
	return (plain === bare ? runCommands : strictRunCommands).some((pattern) =>
		pattern.test(plain),
	);
}

/** One command, without a leading `NAME=value` setting: does it set the project up? */
function setsUp(command: string): boolean {
	const bare = bareOf(command);
	return setupCommands.some((pattern) => pattern.test(bare));
}

/** A command written in running text: does it start the project? Only known programs count there. */
function startsProjectInText(command: string): boolean {
	const bare = bareOf(command);
	if (notRunCommands.some((pattern) => pattern.test(bare))) return false;
	return strictRunCommands.some((pattern) => pattern.test(bare));
}

/** A line is of a kind when any command in it is (`cd app && npm start`). */
function lineIs(line: string, test: (command: string) => boolean): boolean {
	return line.split(/&&|\|\||;/).some((part) => test(part.trim()));
}

/** A line that begins with the `$ ` of a shell prompt: `$ npm install`. A PHP variable (`$x`) or jQuery (`$(`) has no space after the dollar sign. */
const promptedLine = /^\s*\$\s+\S/m;

/**
 * Every command line of the shell code blocks (or blocks with no language), in order: the code
 * blocks in other languages (JSX, JSON, Python) are code to read, not commands to type. A block
 * labelled as something else (`md`, say) whose lines begin with a `$ ` prompt is a shell session
 * all the same.
 */
export function shellCommandLines(
	blocks: readonly ReadmeCodeBlock[],
): string[] {
	return blocks
		.filter(
			(block) =>
				!block.lang ||
				shellLanguages.includes(block.lang.toLowerCase()) ||
				promptedLine.test(block.text),
		)
		.flatMap((block) => commandLines(block.text));
}

/** The command lines of the shell code blocks that pass a test: at most ten, without repeats. */
function findCommands(
	blocks: readonly ReadmeCodeBlock[],
	test: (command: string) => boolean,
): string[] {
	const found = new Set(
		shellCommandLines(blocks).filter((line) => lineIs(line, test)),
	);
	return [...found].slice(0, maxCommands);
}

/**
 * The command lines in shell code blocks (or blocks with no language) that start the project:
 * `npm start`, `python app.py`, `docker run ...`, `./play.sh`, any program given flags. Installing,
 * copying, cloning and building are not run commands. At most ten, without repeats.
 */
export function findRunCommands(blocks: readonly ReadmeCodeBlock[]): string[] {
	const found = findCommands(blocks, startsProject);
	return found.length > 0 ? found : ownCommandLines(shellCommandLines(blocks));
}

/** A name as a program key: case, dashes, dots and underscores do not tell `ctf-party` from `ctf_party`. */
const programKey = (name: string): string =>
	name.toLowerCase().replace(/[^a-z0-9]/g, "");

/** A program named by fewer letters than this is too easily a word or a shell built-in to prove anything. */
const shortestOwnName = 3;

/**
 * The command lines of the shell code blocks that run the project by its own name: `ctf-party 'x'
 * to_hex` in a project called ctf-party, `./mytool init`, with or without a flag. A README for a
 * tool shows its name followed by what to give it, and only a flag right after the name matched
 * before. At most ten, without repeats.
 */
export function namedCommands(
	blocks: readonly ReadmeCodeBlock[],
	names: readonly string[],
): string[] {
	const keys = names
		.map(programKey)
		.filter((key) => key.length >= shortestOwnName);
	const found = shellCommandLines(blocks).filter((line) => {
		const program = line.replace(assignments, "").split(/\s+/)[0] ?? "";
		// A name with a slash after it is a folder in a drawing of the files, not a program.
		if (/[\\/]$/.test(program)) return false;
		return keys.includes(programKey(program.replace(/^\.{0,2}[\\/]/, "")));
	});
	return [...new Set(found)].slice(0, maxCommands);
}

/** Code block languages that hold data or text, not a program that uses the project. */
const dataLanguages = new Set([
	"json",
	"jsonc",
	"yaml",
	"yml",
	"toml",
	"ini",
	"xml",
	"diff",
	"env",
	"dotenv",
	"dockerfile",
	"csv",
	"md",
	"markdown",
	"properties",
	"log",
	"output",
	"plaintext",
	"plain",
]);

/**
 * The code blocks written in a programming language, which show a library's code in use: not shell
 * commands, and not data or settings files.
 */
export function usageExamples(
	blocks: readonly ReadmeCodeBlock[],
): ReadmeCodeBlock[] {
	return blocks.filter((block) => {
		const lang = block.lang?.toLowerCase();
		return (
			lang !== undefined &&
			!shellLanguages.includes(lang) &&
			!dataLanguages.has(lang)
		);
	});
}

/** How many lines have to start with the same program for it to be the project's own command. */
const repeatedProgram = 3;

/**
 * When no line is a known way to start a project, the program the README runs again and again is
 * the project's own command: `hcai chat ...`, `hcai models list ...`, `hcai image ...`. Lines that
 * set up, copy or fetch are not counted. At most ten lines, without repeats.
 */
function ownCommandLines(lines: readonly string[]): string[] {
	const byProgram = new Map<string, string[]>();
	for (const line of lines) {
		const bare = line.replace(assignments, "");
		if (notRunCommands.some((pattern) => pattern.test(bare)) || setsUp(bare)) {
			continue;
		}
		const program = bare.split(/\s+/)[0]?.toLowerCase() ?? "";
		if (!/^[a-z][\w.-]*$/.test(program) || genericPrograms.includes(program)) {
			continue;
		}
		byProgram.set(program, [...(byProgram.get(program) ?? []), line]);
	}
	const most = [...byProgram.values()]
		.map((own) => [...new Set(own)])
		.sort((a, b) => b.length - a.length)[0];
	return most !== undefined && most.length >= repeatedProgram
		? most.slice(0, maxCommands)
		: [];
}

/**
 * The command lines in shell code blocks that set the project up: `npm install`, `pip install -r
 * requirements.txt`, `git clone ...`, `make`. At most ten, without repeats.
 */
export function findSetupCommands(
	blocks: readonly ReadmeCodeBlock[],
): string[] {
	return findCommands(blocks, setsUp);
}

/**
 * The lines of any code block, whatever its language, that add the project to another one as a
 * dependency: a Gradle `implementation "group:artifact:1.0"`, a Maven `<dependency>`, an sbt
 * `libraryDependencies`, a Julia `Pkg.add`. That is how a library is set up where the installer is a
 * build file. At most ten, without repeats.
 */
export function findDependencyLines(
	blocks: readonly ReadmeCodeBlock[],
): string[] {
	const found = new Set(
		blocks
			.flatMap((block) => block.text.split(/\r?\n/))
			.map((line) => line.trim())
			.filter((line) => dependencyDeclarations.some((rule) => rule.test(line))),
	);
	return [...found].slice(0, maxCommands);
}

const longestInlineCommand = 120;

/**
 * The commands among strings that were written in running text: an inline code span ("Run
 * `npm install`"), a quoted command (just use "pip install hcai"), or a list item that is only the
 * command. Each is judged like a code block line, but a run command has to name a known program.
 */
export function findInlineCommands(
	candidates: readonly string[],
): InlineCommands {
	const clean = [
		...new Set(
			candidates
				.map((text) => text.trim().replace(prompt, "").trim())
				.filter(
					(text) =>
						text !== "" &&
						text.length <= longestInlineCommand &&
						!comment.test(text),
				),
		),
	];
	return {
		setup: clean.filter((text) => lineIs(text, setsUp)).slice(0, maxCommands),
		run: clean
			.filter((text) => lineIs(text, startsProjectInText))
			.slice(0, maxCommands),
	};
}
