import { describe, expect, it } from "vitest";
import { summariseReadme } from "./readme.ts";

// A beginner's steps run on from the sentence to the command with no fence: the Markdown reader
// joins the lines into one paragraph, so the command is the line after a colon. These READMEs are
// synthetic, in the shape of real student projects.

const steps = [
	"# Stock organiser",
	"",
	"A small program that keeps track of the plants in a nursery.",
	"",
	"## How to use",
	"",
	"1. Clone the project:",
	"   git clone https://github.com/someone/stock-organiser",
	"2. Install the connector:",
	"   pip install mysql-connector-python",
	"3. Run the program:",
	"   python plant_stock_organizer.py",
].join("\n");

describe("a command on the line after a colon", () => {
	it("is a set-up command", () => {
		expect(summariseReadme(steps).inlineCommands.setup).toEqual([
			"git clone https://github.com/someone/stock-organiser",
			"pip install mysql-connector-python",
		]);
	});

	it("is a command that starts the project", () => {
		expect(summariseReadme(steps).inlineCommands.run).toEqual([
			"python plant_stock_organizer.py",
		]);
	});

	it("is read in a paragraph that is not a list item", () => {
		const summary = summariseReadme(
			"## Install\n\nInstall the dependencies:\nnpm install\n\nStart it:\nnpm start\n",
		);
		expect(summary.inlineCommands.setup).toEqual(["npm install"]);
		expect(summary.inlineCommands.run).toEqual(["npm start"]);
	});

	it("is read when the line ends with two spaces or a backslash", () => {
		const summary = summariseReadme(
			"## Install\n\nInstall the dependencies:  \nnpm install\n\nStart it:\\\nnpm start\n",
		);
		expect(summary.inlineCommands.setup).toEqual(["npm install"]);
		expect(summary.inlineCommands.run).toEqual(["npm start"]);
	});

	it("is not read when the line after the colon is a sentence", () => {
		const summary = summariseReadme(
			"## Install\n\nBefore you start:\ngo to the settings and pick a theme.\n\nOpen the app:\nrun it from the start menu.\n",
		);
		expect(summary.inlineCommands).toEqual({ setup: [], run: [] });
	});

	it("is not read when the line is a sentence that wraps after a colon", () => {
		const summary = summariseReadme(
			"## Notes\n\nRecipes for one shell carry its tag:\nbash loops are hidden in fish, and fish builtins are hidden in bash.\n",
		);
		expect(summary.inlineCommands).toEqual({ setup: [], run: [] });
	});

	it("is read when it ends with a path or a dot argument", () => {
		const summary = summariseReadme(
			"## Install\n\nInstall the package:\npip install -e .\n",
		);
		expect(summary.inlineCommands.setup).toEqual(["pip install -e ."]);
	});

	it("is not added when the line holds a code span: the span is read by itself", () => {
		const summary = summariseReadme(
			'## Install\n\nML extras are optional:\n`pip install -e ".[ml]"`, or leave them out.\n',
		);
		expect(summary.inlineCommands.setup).toEqual(['pip install -e ".[ml]"']);
	});

	it("is not read when the colon is not at the end of the line before it", () => {
		const summary = summariseReadme(
			"## Install\n\nThe command is npm install: it takes a minute\nnpm install\n",
		);
		expect(summary.inlineCommands).toEqual({ setup: [], run: [] });
	});

	it("is not read in a paragraph with no line break", () => {
		const summary = summariseReadme(
			"## Install\n\nInstall the dependencies: pip install requests\n",
		);
		expect(summary.inlineCommands).toEqual({ setup: [], run: [] });
	});

	it("does not turn the paragraph into a code block", () => {
		const summary = summariseReadme(steps);
		expect(summary.codeBlocks).toEqual([]);
		expect(
			summary.sections.find((s) => s.heading === "How to use"),
		).toMatchObject({ codeBlocks: 0, numberedItems: 3 });
	});
});
