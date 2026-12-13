import { describe, expect, it } from "vitest";
import type { ChangedFile } from "../model/github.ts";
import {
	type ChangedKind,
	changedKind,
	changesProject,
	summariseChanged,
} from "./changed-files.ts";

const file = (path: string, additions = 3, deletions = 0): ChangedFile => ({
	path,
	additions,
	deletions,
});

describe("changedKind", () => {
	it.each<[string, ChangedKind]>([
		["README.md", "documentation"],
		["readme", "documentation"],
		["README.rst", "documentation"],
		["docs/guide/setup.html", "documentation"],
		["doc/notes.txt", "documentation"],
		["notes/ideas.md", "documentation"],
		["LICENSE", "documentation"],
		["LICENSE.txt", "documentation"],
		["COPYING", "documentation"],
		["LICENSE-MIT", "documentation"],
		["LICENSE_APACHE", "documentation"],
		["frontend/public/fonts/LICENSE-LatinModern.txt", "documentation"],
		["license_check.py", "project"],
		["licenses/loader.js", "project"],
		["CHANGELOG", "documentation"],
		["packages/app/CHANGELOG.md", "documentation"],
		["assets/logo.png", "picture"],
		["screenshots/Menu.JPG", "picture"],
		["public/icon.svg", "picture"],
		["package-lock.json", "lockfile"],
		["frontend/yarn.lock", "lockfile"],
		["Cargo.lock", "lockfile"],
		["uv.lock", "lockfile"],
		["src/main.py", "project"],
		["index.html", "project"],
		["requirements.txt", "project"],
		["CMakeLists.txt", "project"],
		["package.json", "project"],
		[".github/workflows/ci.yml", "project"],
		["src/docs.py", "project"],
		["src/docs/parser.py", "project"],
		["readme_parser.py", "project"],
		["licensing/check.py", "project"],
	])("%s is %s", (path, kind) => {
		expect(changedKind(path)).toBe(kind);
	});
});

describe("summariseChanged", () => {
	it("counts each kind and the lines", () => {
		expect(
			summariseChanged([
				file("src/a.py", 10, 2),
				file("src/b.py", 1, 1),
				file("README.md", 4, 0),
				file("shot.png", 0, 0),
				file("package-lock.json", 100, 90),
			]),
		).toEqual({
			files: 5,
			project: 2,
			documentation: 1,
			pictures: 1,
			lockfiles: 1,
			additions: 115,
			deletions: 93,
			projectLines: 14,
		});
	});

	it("is all zeros for no files", () => {
		expect(summariseChanged([]).files).toBe(0);
		expect(summariseChanged([]).projectLines).toBe(0);
	});
});

describe("changesProject", () => {
	it("is no for a commit of documentation, pictures and lockfiles alone", () => {
		expect(
			changesProject(
				[file("README.md", 50), file("logo.png", 0, 0), file("yarn.lock", 300)],
				1,
			),
		).toBe(false);
	});

	it("needs the lines of the project's own files to reach the bar", () => {
		expect(changesProject([file("a.py", 2, 1)], 5)).toBe(false);
		expect(changesProject([file("a.py", 3, 2)], 5)).toBe(true);
		expect(changesProject([file("a.py", 3), file("b.py", 0, 2)], 5)).toBe(true);
	});

	it("does not count the lines of a README towards the bar", () => {
		expect(changesProject([file("a.py", 1), file("README.md", 40)], 5)).toBe(
			false,
		);
	});

	it("takes a project file with no line counts (a binary one) as a change", () => {
		expect(changesProject([file("models/hero.glb", 0, 0)], 5)).toBe(true);
	});

	it("is no for no files at all", () => {
		expect(changesProject([], 0)).toBe(false);
	});
});
