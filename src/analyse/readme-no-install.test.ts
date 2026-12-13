import { describe, expect, it } from "vitest";
import { noInstallSentence } from "./readme-no-install.ts";

describe("noInstallSentence", () => {
	it.each([
		"No install. Python 3.8 or newer, standard library only.",
		"Nothing to install: copy the file and run it.",
		"There is nothing to install.",
		"No installation needed, it is one script.",
		"No installation is required.",
		"No dependencies to install.",
		"No setup required",
		"Nothing needs to be installed first.",
	])("finds it in %j", (text) => {
		expect(noInstallSentence(text)).toBeDefined();
	});

	it("gives the sentence, trimmed, from a longer README", () => {
		expect(
			noInstallSentence(
				"# Tool\n\nPack a codebase.\n\n## Run it\n\nNo install. Python 3.8 or newer.\n\n```\npython3 tool.py\n```\n",
			),
		).toBe("No install.");
	});

	it.each([
		"Try it online, no installation: https://example.com/app",
		"No installation in the browser, open the demo.",
		"Run it in the cloud, no install.",
		"Install it with pip install tool.",
		"This project has zero dependencies.",
		"Standard library only.",
		"Installation",
		"There are no known issues.",
		"",
	])("does not find it in %j", (text) => {
		expect(noInstallSentence(text)).toBeUndefined();
	});

	it("cuts a very long sentence", () => {
		const sentence = `No install ${"and nothing else ".repeat(30)}.`;
		expect(noInstallSentence(sentence)?.length).toBe(160);
	});
});
