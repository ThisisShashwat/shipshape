import { describe, expect, it } from "vitest";
import type { Facts } from "../model/facts.ts";
import { readmeHowtoChecks } from "./readme-howto.ts";
import { contextOf, read, readmeOf, repoFacts, treeOf } from "./test-facts.ts";

// How a README phrases its set-up and its technology, in the shapes real projects used. Every README
// here is hand-made (synthetic), written in the shape of the project it stands for, never copied.
function run(id: string, overrides: Partial<Facts>) {
	const check = readmeHowtoChecks[id];
	if (!check) throw new Error(`no check ${id}`);
	return check(
		contextOf({
			repo: read(repoFacts()),
			tree: read(treeOf("README.md", "lib/main.dart")),
			languages: read({ Dart: 9000, "C++": 1200 }),
			files: read({}),
			...overrides,
		}),
	);
}

describe("README-SETUP on a section about self-hosting", () => {
	const selfHost =
		"# Quiz\n\n## How to self-host\n\n1. Set up the backend service.\n2. Copy `.env.example` to `.env`.\n3. Run `flutter pub get`.\n4. Run `flutter build web --release`.\n";

	it("is met: self-hosting is how a project that people run themselves is set up", () => {
		const result = run("README-SETUP", { readme: readmeOf(selfHost) });
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining('The section "How to self-host"'),
		});
	});

	it("needs steps in the section, as any set-up section does", () => {
		const result = run("README-SETUP", {
			readme: readmeOf("# Quiz\n\n## Self hosting\n\nIt is possible.\n"),
		});
		expect(result.kind).toBe("borderline");
	});
});

describe("README-TECH on a sentence that says what the project is made with", () => {
	it("is met by a subtitle that says built with and names the tools", () => {
		const result = run("README-TECH", {
			readme: readmeOf(
				"# Quiz\n## An open-source quiz game built with Flutter and Appwrite.\n\n![banner](banner.png)\n\n## How to play\n\nCreate a quiz.\n",
			),
		});
		expect(result).toMatchObject({
			kind: "met",
			summary:
				'The README says what the project is made with: "built with Flutter and Appwrite".',
		});
	});

	it("is met by a sentence in the body that names two tools", () => {
		const result = run("README-TECH", {
			readme: readmeOf(
				"# The Blue Worm\n\nThis website is made using Django and Bootstrap.\n",
			),
		});
		expect(result.kind).toBe("met");
	});

	it("is met by a sentence that names one framework", () => {
		const result = run("README-TECH", {
			readme: readmeOf(
				"# The Blue Worm\n\nThis website is made using the Django framework.\n",
			),
		});
		expect(result).toMatchObject({
			kind: "met",
			summary:
				'The README says what the project is made with: "made using the Django framework".',
		});
	});

	it("is met by a line that says the project uses one tool", () => {
		const result = run("README-TECH", {
			readme: readmeOf(
				"# The Blue Worm\n\nA small site. It uses Django to serve its pages.\n",
			),
		});
		expect(result.kind).toBe("met");
	});

	it("is not met by a README that names no tool, however it is phrased", () => {
		const result = run("README-TECH", {
			readme: readmeOf(
				"# The Blue Worm\n\nA site that was made in a weekend. It uses your camera and runs in the browser.\n",
			),
		});
		expect(result.kind).toBe("notMet");
	});

	it("is not met by a feeling: made with love", () => {
		const result = run("README-TECH", {
			readme: readmeOf(
				"# Quiz\n\nA quiz game. Made with love for Hack Club.\n",
			),
		});
		expect(result.kind).toBe("notMet");
	});
});
