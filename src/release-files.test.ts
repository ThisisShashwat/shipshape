// The release workflow puts the files of its jobs in one folder and checks it before it creates the
// release (scripts/check-release-files.ts). The names and the sums are data, so they are tested here;
// that each sum matches its file is checked by `sha256sum --check`, which only the workflow runs.
// The folders in these tests are made by the tests and labelled synthetic.
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
	nameProblems,
	programs,
	releaseFiles,
	sumIsFor,
} from "../scripts/release-files.ts";
import { sumLine } from "../scripts/sea.ts";

const sum = "a".repeat(64);
const root = fileURLToPath(new URL("../", import.meta.url));

describe("what a release holds", () => {
	it("is the bundle and an executable for Linux, Windows and macOS, each with its sum", () => {
		expect(releaseFiles).toEqual([
			"shipshape.mjs",
			"shipshape.mjs.sha256",
			"shipshape-linux-x64",
			"shipshape-linux-x64.sha256",
			"shipshape-windows-x64.exe",
			"shipshape-windows-x64.exe.sha256",
			"shipshape-macos-arm64",
			"shipshape-macos-arm64.sha256",
		]);
		expect(programs).toEqual(
			releaseFiles.filter((f) => !f.endsWith(".sha256")),
		);
	});
});

describe("the names in a folder (synthetic)", () => {
	it("are fine when they are exactly the files of a release, in any order", () => {
		expect(nameProblems([...releaseFiles].reverse())).toEqual([]);
	});

	it("name every file that is missing", () => {
		expect(
			nameProblems(
				releaseFiles.filter(
					(f) => f !== "shipshape-macos-arm64" && f !== "shipshape.mjs.sha256",
				),
			),
		).toEqual([
			"missing: shipshape.mjs.sha256",
			"missing: shipshape-macos-arm64",
		]);
		expect(nameProblems([])).toHaveLength(8);
	});

	it("name a program whose sum is missing, and a sum whose program is missing", () => {
		expect(
			nameProblems(
				releaseFiles.filter((f) => f !== "shipshape-linux-x64.sha256"),
			),
		).toEqual(["missing: shipshape-linux-x64.sha256"]);
		expect(
			nameProblems(releaseFiles.filter((f) => f !== "shipshape-linux-x64")),
		).toEqual(["missing: shipshape-linux-x64"]);
	});

	it("name a file that does not belong, such as a leftover folder or a misspelt file", () => {
		expect(nameProblems([...releaseFiles, "bundle"])).toEqual([
			"not part of a release: bundle",
		]);
		expect(
			nameProblems([
				...releaseFiles.filter((f) => f !== "shipshape-windows-x64.exe"),
				"shipshape-win-x64.exe",
			]),
		).toEqual([
			"missing: shipshape-windows-x64.exe",
			"not part of a release: shipshape-win-x64.exe",
		]);
	});

	it("do not let an executable for a processor nobody builds for through", () => {
		expect(nameProblems([...releaseFiles, "shipshape-linux-arm64"])).toEqual([
			"not part of a release: shipshape-linux-arm64",
		]);
	});
});

describe("a sum file (synthetic)", () => {
	it("is the line the build writes: the sum, two spaces, the name of the program, a newline", () => {
		expect(sumIsFor("shipshape.mjs", sumLine(sum, "shipshape.mjs"))).toBe(true);
		expect(sumIsFor("shipshape.mjs", `${sum}  shipshape.mjs\n`)).toBe(true);
	});

	it.each([
		["names another program", `${sum}  shipshape-linux-x64\n`],
		["names the sum file", `${sum}  shipshape.mjs.sha256\n`],
		["has one space", `${sum} shipshape.mjs\n`],
		["marks the file as binary", `${sum} *shipshape.mjs\n`],
		["has no newline", `${sum}  shipshape.mjs`],
		["ends a line the Windows way", `${sum}  shipshape.mjs\r\n`],
		["has a second line", `${sum}  shipshape.mjs\n${sum}  shipshape.mjs\n`],
		["has a sum that is too short", `${"a".repeat(63)}  shipshape.mjs\n`],
		["has a sum that is too long", `${"a".repeat(65)}  shipshape.mjs\n`],
		["has a sum that is not hexadecimal", `${"g".repeat(64)}  shipshape.mjs\n`],
		["has a sum in capitals", `${"A".repeat(64)}  shipshape.mjs\n`],
		["is empty", ""],
	])("is refused when it %s", (_, text) => {
		expect(sumIsFor("shipshape.mjs", text)).toBe(false);
	});

	it("does not take a dot in the name for any character", () => {
		expect(sumIsFor("shipshape.mjs", `${sum}  shipshapexmjs\n`)).toBe(false);
	});
});

describe("scripts/check-release-files.ts run on a folder (synthetic)", () => {
	/** A new folder under the ignored .tmp folder (a name of its own, so no earlier run's files are in it). */
	function folderWith(files: Record<string, string>): string {
		const folder = join(root, ".tmp", "release-files", randomUUID());
		mkdirSync(folder, { recursive: true });
		for (const [name, text] of Object.entries(files)) {
			writeFileSync(join(folder, name), text);
		}
		return folder;
	}
	const complete = (): Record<string, string> =>
		Object.fromEntries(
			releaseFiles.map((name) => [
				name,
				name.endsWith(".sha256")
					? sumLine(sum, name.slice(0, -".sha256".length))
					: `the file ${name}`,
			]),
		);
	const check = (...args: string[]) =>
		spawnSync(process.execPath, ["scripts/check-release-files.ts", ...args], {
			cwd: root,
			encoding: "utf8",
		});

	it("lists the files and exits 0 for a folder that holds a release", () => {
		const result = check(folderWith(complete()));
		expect(result.status).toBe(0);
		expect(result.stderr).toBe("");
		for (const name of releaseFiles) expect(result.stdout).toContain(name);
	});

	it("exits 1 and says what is missing", () => {
		const files = complete();
		delete files["shipshape-macos-arm64"];
		const result = check(folderWith(files));
		expect(result.status).toBe(1);
		expect(result.stderr).toBe("missing: shipshape-macos-arm64\n");
	});

	it("exits 1 for a file that does not belong, and for an empty folder", () => {
		const result = check(folderWith({ ...complete(), "notes.txt": "" }));
		expect(result.status).toBe(1);
		expect(result.stderr).toBe("not part of a release: notes.txt\n");
		expect(check(folderWith({})).status).toBe(1);
	});

	it("exits 1 for a sum file that names another program than the one beside it", () => {
		const files = complete();
		files["shipshape-linux-x64.sha256"] = sumLine(
			sum,
			"shipshape-windows-x64.exe",
		);
		const result = check(folderWith(files));
		expect(result.status).toBe(1);
		expect(result.stderr).toBe(
			"shipshape-linux-x64.sha256 does not name shipshape-linux-x64 in the form sha256sum reads\n",
		);
	});

	it("says how to use it when it is given no folder", () => {
		const result = check();
		expect(result.status).not.toBe(0);
		expect(result.stderr).toContain(
			"usage: node scripts/check-release-files.ts",
		);
	});
});
