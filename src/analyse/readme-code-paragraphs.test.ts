import { describe, expect, it } from "vitest";
import { summariseReadme } from "./readme.ts";

// A command written as a paragraph of its own between single backticks is a code block by another
// name. These READMEs are synthetic, in the shape of real student and tool READMEs.

const installation = [
	"# Tool",
	"",
	"## Installation and Execution",
	"",
	"Create a virtual environment:",
	"",
	"`py -3.12 -m venv .venv`",
	"",
	"Install the dependencies:",
	"",
	'`& ".\\.venv\\Scripts\\python.exe" -m pip install -r requirements.txt`',
	"",
	"Launch the dashboard:",
	"",
	'`& ".\\.venv\\Scripts\\python.exe" -m streamlit run app.py`',
].join("\n");

describe("a command in a paragraph of its own", () => {
	it("counts as a code block of its section, with the command as its text", () => {
		const summary = summariseReadme(installation);
		const section = summary.sections.find(
			(found) => found.heading === "Installation and Execution",
		);
		expect(section?.codeBlocks).toBe(3);
		expect(summary.codeBlocks.map((block) => block.text)).toEqual([
			"py -3.12 -m venv .venv",
			'& ".\\.venv\\Scripts\\python.exe" -m pip install -r requirements.txt',
			'& ".\\.venv\\Scripts\\python.exe" -m streamlit run app.py',
		]);
	});

	it("is read for the commands that start the project", () => {
		expect(summariseReadme(installation).runCommands).toEqual([
			'& ".\\.venv\\Scripts\\python.exe" -m streamlit run app.py',
		]);
	});

	it("is not prose: its words are not counted", () => {
		const summary = summariseReadme("## Run\n\n`npm start`\n");
		expect(summary.sections[0]?.words).toBe(0);
	});

	it("holds several code spans on lines of their own", () => {
		const summary = summariseReadme(
			"## Setup\n\n`npm install`  \n`npm start`\n",
		);
		expect(summary.codeBlocks.map((block) => block.text)).toEqual([
			"npm install\nnpm start",
		]);
	});

	it("is not one when what is in backticks is not a command", () => {
		const summary = summariseReadme(
			"## Installation\n\n`config.json`\n\n`localhost:8501`\n\n`Ctrl+C`\n",
		);
		expect(summary.codeBlocks).toEqual([]);
		expect(summary.sections[0]?.codeBlocks).toBe(0);
	});

	it("is not one when there is text around the code", () => {
		const summary = summariseReadme(
			"## Installation\n\nRun `npm install` first.\n\n`npm start` starts it.\n",
		);
		expect(summary.codeBlocks).toEqual([]);
		expect(summary.sections[0]?.codeBlocks).toBe(0);
	});

	it("is left a list item when it is one: the item is the step", () => {
		const summary = summariseReadme(
			"## Installation\n\n1. `npm install`\n2. `npm start`\n",
		);
		expect(summary.codeBlocks).toEqual([]);
		expect(summary.sections[0]?.numberedItems).toBe(2);
	});
});
