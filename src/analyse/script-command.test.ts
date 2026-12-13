import { describe, expect, it } from "vitest";
import { classifyUrl } from "./classify.ts";
import { summariseReadme } from "./readme.ts";
import { runsOwnScript } from "./script-command.ts";
import { detectType } from "./type.ts";

describe("runsOwnScript", () => {
	const paths = [
		"tool.py",
		"src/pack.py",
		"app.py",
		"examples/demo.py",
		"run.js",
	];

	it("is true for a script of the tree given an argument or a flag", () => {
		expect(runsOwnScript(["python3 tool.py ./repo"], paths)).toBe(true);
		expect(runsOwnScript(["python tool.py --budget 100k"], paths)).toBe(true);
		expect(runsOwnScript(["py -3 tool.py --help"], paths)).toBe(true);
		expect(runsOwnScript(["uv run tool.py --help"], paths)).toBe(true);
		expect(runsOwnScript(["uv run python tool.py x"], paths)).toBe(true);
		expect(runsOwnScript(["node run.js --fast"], paths)).toBe(true);
	});

	it("reads a path the way the tree lists it", () => {
		expect(runsOwnScript(["python ./tool.py x"], paths)).toBe(true);
		expect(runsOwnScript(["python .\\tool.py x"], paths)).toBe(true);
		expect(runsOwnScript(["python Tool.PY x"], paths)).toBe(true);
	});

	it("is false for a script in a folder: a helper, an example or a test", () => {
		expect(runsOwnScript(["python src/pack.py x"], paths)).toBe(false);
		expect(runsOwnScript(["python ./src/pack.py x"], paths)).toBe(false);
		expect(runsOwnScript(["python src\\pack.py x"], paths)).toBe(false);
		expect(
			runsOwnScript(
				["python scripts/get_data.py --all"],
				["scripts/get_data.py"],
			),
		).toBe(false);
	});

	it("is false when what follows the script is a comment, a redirect or a pipe", () => {
		expect(runsOwnScript(["python tool.py   # check prices once"], paths)).toBe(
			false,
		);
		expect(runsOwnScript(["python tool.py > out.txt"], paths)).toBe(false);
		expect(runsOwnScript(["python tool.py 2>&1"], paths)).toBe(false);
		expect(runsOwnScript(["python tool.py | less"], paths)).toBe(false);
		expect(runsOwnScript(["python tool.py < in.txt"], paths)).toBe(false);
		expect(runsOwnScript(["python tool.py <repo>"], paths)).toBe(true);
		expect(runsOwnScript(["python tool.py x   # then this"], paths)).toBe(true);
	});

	it("finds the command in a chain", () => {
		expect(runsOwnScript(["cd repo && python3 tool.py x"], paths)).toBe(true);
	});

	it("is false for a script given nothing", () => {
		expect(runsOwnScript(["python3 tool.py"], paths)).toBe(false);
	});

	it("is false for a module, which names no script", () => {
		expect(runsOwnScript(["python -m tool --verbose"], paths)).toBe(false);
	});

	it("is false for a script the tree does not hold", () => {
		expect(runsOwnScript(["python3 other.py x"], paths)).toBe(false);
	});

	it("is false for a server script", () => {
		expect(runsOwnScript(["python app.py --port 8000"], paths)).toBe(false);
		expect(runsOwnScript(["python manage.py runserver"], ["manage.py"])).toBe(
			false,
		);
	});

	it("is false for a set-up script", () => {
		expect(runsOwnScript(["python setup.py install"], ["setup.py"])).toBe(
			false,
		);
	});

	it("is false for a script in an examples folder", () => {
		expect(runsOwnScript(["python examples/demo.py x"], paths)).toBe(false);
	});
});

// The shape of a single-script tool (synthetic): one file, run with a repository and a flag.
const readme = [
	"# pack",
	"",
	"Packs the files of a repository into one prompt that fits a budget.",
	"",
	"## Usage",
	"",
	"```bash",
	"python3 tool.py <repo> --budget 100k",
	"```",
].join("\n");

function detect(paths: string[], text = readme) {
	return detectType({
		playable: classifyUrl(""),
		tree: {
			entries: paths.map((path) => ({ path, type: "blob" })),
			truncated: false,
			empty: false,
		},
		readmeText: text,
		readme: summariseReadme(text),
	});
}

describe("a Python script with one command line", () => {
	it("is a command line tool when its own file is in the tree", () => {
		const detection = detect(["tool.py", "README.md"]);
		expect(detection.types).toEqual(["cli"]);
		expect(detection.signals.map(({ why }) => why)).toContain(
			"the README runs a script of the repository with a flag or an argument",
		);
	});

	it("is not typed when the script is not in the tree", () => {
		expect(detect(["README.md", "pack.py"]).types).toEqual([]);
	});

	it("is not typed from a command that names a module", () => {
		const text = readme.replace("python3 tool.py", "python3 -m tool");
		expect(detect(["tool.py", "README.md"], text).types).toEqual([]);
	});

	it("does not outweigh a web app: a Flask server run with a flag is still one", () => {
		const text = readme.replace("python3 tool.py", "python3 app.py");
		const detection = detect(["app.py", "templates/index.html"], text);
		expect(detection.types).not.toContain("cli");
	});
});
