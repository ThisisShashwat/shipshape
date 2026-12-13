import { describe, expect, it } from "vitest";
import { pythonModuleName as nameIn } from "./python-module.ts";
import { parseToml } from "./toml.ts";

const pythonModuleName = (texts: readonly string[]) => nameIn(parseToml, texts);

describe("pythonModuleName", () => {
	it("is the project's name as a folder: lower case, with an underscore for a dash", () => {
		expect(pythonModuleName(['[project]\nname = "my-tool"\n'])).toBe("my_tool");
	});

	it("reads Poetry's name when the project table has none", () => {
		expect(pythonModuleName(['[tool.poetry]\nname = "Poet-Lib"\n'])).toBe(
			"poet_lib",
		);
	});

	it("prefers the project table to Poetry's", () => {
		expect(
			pythonModuleName([
				'[project]\nname = "first"\n[tool.poetry]\nname = "second"\n',
			]),
		).toBe("first");
	});

	it("goes on to the next file when one names nothing", () => {
		expect(
			pythonModuleName([
				"[tool.ruff]\nline-length = 88\n",
				'[project]\nname = "x"\n',
			]),
		).toBe("x");
	});

	it("is nothing when no file names a package, and for no file", () => {
		expect(
			pythonModuleName(["[tool.ruff]\nline-length = 88\n"]),
		).toBeUndefined();
		expect(pythonModuleName([])).toBeUndefined();
	});

	it("stops at a file that is not TOML instead of trying the ones after it", () => {
		expect(
			pythonModuleName(["name = = broken", '[project]\nname = "later"\n']),
		).toBeUndefined();
	});

	it("ignores a name that is not a string", () => {
		expect(pythonModuleName(["[project]\nname = 3\n"])).toBeUndefined();
	});
});
