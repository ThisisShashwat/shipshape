import { describe, expect, it } from "vitest";
import { readmeHowtoChecks } from "./readme-howto.ts";
import {
	contextOf,
	failed,
	read,
	readmeOf,
	repoFacts,
	treeOf,
} from "./test-facts.ts";

// Languages whose names are ordinary words (Go, Shell, C, R): the bare name proves nothing ("go to
// the settings"), but forms that are not ordinary words do. Every README here is hand-made
// (synthetic), in the shape of the READMEs of real command line tools and packages.

function tech(markdown: string, languages: Record<string, number>) {
	const check = readmeHowtoChecks["README-TECH"];
	if (!check) throw new Error("no check README-TECH");
	return check(
		contextOf({
			repo: read(repoFacts()),
			tree: read(treeOf("README.md")),
			readme: readmeOf(markdown),
			languages: read(languages),
			files: failed({ reason: "timeout" }),
		}),
	);
}

describe("README-TECH for a project in Go", () => {
	it.each([
		[
			"a go install command",
			"A tool.\n\n```sh\ngo install example.com/t@latest\n```",
		],
		["go build", "A tool.\n\n```sh\ngo build ./cmd/t\n```"],
		["Golang", "A tool, written for Golang developers."],
		["a requirement", "A tool. Requires Go 1.23 or newer."],
		["written in Go", "A tool written in Go."],
		["a Go CLI", "A fast Go CLI for lists."],
		["a block fenced as go", "A library.\n\n```go\nx := 1\n```"],
		["go.mod", "A library. See go.mod for the module."],
	])("is named by %s", (_, body) => {
		expect(tech(`# T\n\n${body}\n`, { Go: 9000 })).toMatchObject({
			kind: "met",
			summary: "The README names the technology: Go.",
		});
	});

	it("is not named by the word go in a sentence", () => {
		expect(
			tech("# T\n\nGo to the settings, then go ahead and press start.\n", {
				Go: 9000,
			}),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("it never names Go"),
			evidence: [{ value: "none" }],
		});
	});

	it("is not named by a block fenced as bash: any README shows its commands that way", () => {
		expect(
			tech("# T\n\nA tool.\n\n```bash\ntool --help\n```\n", { Go: 9000 }).kind,
		).toBe("notMet");
	});

	it("does not raise the bar for a project with a little Shell as well: one name of these is enough", () => {
		expect(
			tech("# T\n\nA tool. Install with `go install example.com/t@latest`.\n", {
				Go: 9000,
				Shell: 300,
			}),
		).toMatchObject({ kind: "met" });
	});

	it("still needs two names when the project has two that are not ordinary words", () => {
		expect(
			tech("# T\n\nA tool. Install with `go install example.com/t@latest`.\n", {
				Go: 9000,
				JavaScript: 3000,
				TypeScript: 2000,
			}),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("fewer than two"),
		});
	});
});

describe("README-TECH for a project in V", () => {
	it.each([
		["vlang", "A small web toolkit made with vlang."],
		["v run", "A game.\n\n```sh\nv run .\n```"],
		["v install", "A library.\n\n```sh\nv install author.tool\n```"],
		["the V programming language", "A tool in the V programming language."],
		["pure V", "A parser in pure V."],
		["a block fenced as v", "A library.\n\n```v\nfn main() {}\n```"],
		["v.mod", "A library. See v.mod for its name."],
	])("is named by %s", (_, body) => {
		expect(tech(`# T\n\n${body}\n`, { V: 9000 })).toMatchObject({
			kind: "met",
			summary: "The README names the technology: V.",
		});
	});

	it("is not named by the bare letter, or by a command that only starts with it", () => {
		expect(
			tech("# T\n\nPress V to switch the view, or use a vector.\n", {
				V: 9000,
			}),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("it never names V"),
		});
	});
});

describe("README-TECH for a project in Shell, C or R", () => {
	it.each([
		["Shell", "a bash script", "A tool, one bash script."],
		["Shell", "a shell script", "A tool, a shell script you copy."],
		["Shell", "zsh", "A prompt for zsh."],
		["C", "gcc", "A tool. Build it with gcc."],
		["C", "a Makefile", "A tool. See the Makefile."],
		["C", "C11", "A tool in C11."],
		["C", "written in C", "A tool written in C."],
		["C", "a block fenced as c", "A tool.\n\n```c\nint x = 1;\n```"],
		[
			"R",
			"install.packages",
			'A package.\n\n```r\ninstall.packages("pkg")\n```',
		],
		["R", "an R package", "An R package for lists."],
		["R", "RStudio", "Open it in RStudio."],
	])("%s is named by %s", (language, _, body) => {
		expect(tech(`# T\n\n${body}\n`, { [language]: 9000 })).toMatchObject({
			kind: "met",
			summary: `The README names the technology: ${language}.`,
		});
	});

	it("is not named by the bare letter or word", () => {
		expect(
			tech("# T\n\nPress C to continue in the shell.\n", {
				C: 9000,
				Shell: 100,
			}),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("it names none of its languages"),
		});
	});

	it("is not named by a block fenced as bash", () => {
		expect(
			tech("# T\n\nA tool.\n\n```bash\ntool run\n```\n", { Shell: 9000 }).kind,
		).toBe("notMet");
	});
});

describe("README-TECH for a language GitHub reports under a longer name than a README uses", () => {
	it.each([
		["Jupyter Notebook", "the word notebooks", "Analysis in three notebooks."],
		["Jupyter Notebook", "Jupyter", "Run it with Jupyter Lab."],
		["Jupyter Notebook", "Colab", "Open it in Colab."],
		["Jupyter Notebook", "an .ipynb file", "Start from analysis.ipynb."],
		["Dockerfile", "Docker", "An image for Docker hosts."],
		[
			"Dockerfile",
			"a block fenced as dockerfile",
			"```dockerfile\nFROM x\n```",
		],
	])("%s is named by %s", (language, _, body) => {
		expect(tech(`# T\n\n${body}\n`, { [language]: 9000 })).toMatchObject({
			kind: "met",
			summary: `The README names the technology: ${language}.`,
		});
	});

	it("a README with none of these still never names it", () => {
		expect(
			tech("# T\n\nA study of house prices.\n", { "Jupyter Notebook": 9000 }),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("it never names Jupyter Notebook"),
		});
	});
});
