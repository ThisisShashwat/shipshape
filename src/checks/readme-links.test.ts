import { describe, expect, it } from "vitest";
import type { Facts } from "../model/facts.ts";
import { readmeLinkChecks } from "./readme-links.ts";
import {
	contextOf,
	failed,
	fullSubmission,
	read,
	readmeOf,
	repoFacts,
	treeOf,
} from "./test-facts.ts";

// Every README and file list here is hand-made (synthetic).
function run(id: string, overrides: Partial<Facts>) {
	const check = readmeLinkChecks[id];
	if (!check) throw new Error(`no check ${id}`);
	return check(
		contextOf({
			repo: read(repoFacts()),
			tree: read(treeOf("README.md", "docs/shot.png", "my shot.png")),
			readmePictures: read([]),
			...overrides,
		}),
	);
}

const images = (markdown: string, overrides: Partial<Facts> = {}) =>
	run("README-IMAGE", { readme: readmeOf(markdown), ...overrides });

describe("README-IMAGE", () => {
	it("a Markdown image whose file is in the repository is met", () => {
		const result = images("# T\n\n![the app](docs/shot.png)\n");
		expect(result).toMatchObject({
			kind: "met",
			summary: "The README shows the project in 1 picture.",
			evidence: [
				{
					label: "Pictures in the README",
					value: "docs/shot.png (in the repository)",
				},
			],
		});
	});

	it.each([
		["an <img> tag", '<img src="docs/shot.png" width="300">'],
		["a ./ path", "![x](./docs/shot.png)"],
		["a leading slash", "![x](/docs/shot.png)"],
		["a query string", "![x](docs/shot.png?raw=true)"],
		["an encoded space", "![x](my%20shot.png)"],
		["a title", '![x](docs/shot.png "The app")'],
	])("finds the file through %s", (_, markdown) => {
		expect(images(`# T\n\n${markdown}\n`).kind).toBe("met");
	});

	it("a picture hosted elsewhere is met, and says it was not loaded", () => {
		const result = images("# T\n\n![x](https://example.com/shot.png)\n");
		expect(result).toMatchObject({
			kind: "met",
			evidence: [
				{
					value:
						"https://example.com/shot.png (hosted elsewhere, not loaded by shipshape)",
				},
			],
		});
	});

	it("an image whose file is not in the repository is not met", () => {
		const result = images("# T\n\n![x](docs/missing.png)\n");
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(
				"1 picture that is not in the repository",
			),
		});
	});

	it("paths are case-sensitive", () => {
		expect(images("# T\n\n![x](Docs/Shot.png)\n").kind).toBe("notMet");
	});

	it("one good picture among broken ones is met, and names the broken ones", () => {
		const result = images("![a](docs/shot.png)\n\n![b](docs/gone.png)\n");
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining(
				"1 image point at files that are not in the repository (docs/gone.png)",
			),
		});
	});

	it("only badges is not met, and says so", () => {
		const result = images(
			"# T\n\n![build](https://img.shields.io/badge/build-passing-green)\n",
		);
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("only badges"),
			evidence: [{ value: "1 badge, no pictures" }],
		});
	});

	it("no image at all is not met", () => {
		const result = images("# T\n\nJust words.\n");
		expect(result).toMatchObject({
			kind: "notMet",
			summary: "The README has no picture of the project.",
			evidence: [{ value: "none" }],
		});
	});

	it("a README whose pictures are only local needs the file list", () => {
		const result = images("![x](docs/shot.png)", {
			tree: failed({ reason: "timeout" }),
		});
		expect(result).toMatchObject({ kind: "unavailable" });
	});

	it("a hosted picture is met even when the file list could not be read", () => {
		const result = images("![x](https://example.com/a.png)", {
			tree: failed({ reason: "timeout" }),
		});
		expect(result.kind).toBe("met");
	});

	it("local pictures not found in a cut file list are met, with the caveat", () => {
		const result = images("![x](docs/other.png)", {
			tree: read({ ...treeOf("README.md"), truncated: true }),
		});
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("could not all be confirmed"),
		});
	});

	it("lists at most five pictures", () => {
		const many = Array.from(
			{ length: 8 },
			(_, i) => `![p${i}](https://x.y/${i}.png)`,
		);
		const result = images(many.join("\n\n"));
		expect(result).toMatchObject({
			summary: "The README shows the project in 8 pictures.",
		});
		const value = "evidence" in result ? (result.evidence[0]?.value ?? "") : "";
		expect(value.split("\n")).toHaveLength(5);
	});

	it("steps aside when there is no README", () => {
		const result = run("README-IMAGE", {
			readme: failed({ reason: "not-found" }),
		});
		expect(result).toMatchObject({ kind: "notApplicable" });
	});
});

describe("README-IMAGE when the only pictures are a logo, an icon or a banner", () => {
	// The shapes of recent small public READMEs (hand-made text): a banner with a tagline, a brand icon with no alt text, a logo in light and dark.
	const withFiles = (...paths: string[]) => ({
		tree: read(treeOf("README.md", ...paths)),
	});

	it("a banner that is a file of the repository is borderline, and names it", () => {
		const result = images(
			"# chipsnitch\n\n![chipsnitch: it snitches on wrong commits](assets/banner.svg)\n",
			withFiles("assets/banner.svg"),
		);
		expect(result).toMatchObject({
			kind: "borderline",
			summary:
				"The README's only picture looks like a logo or a banner (assets/banner.svg), which does not show what the project does. A screenshot, photo or recording would.",
			evidence: [
				{
					label: "Pictures in the README",
					value: "assets/banner.svg (in the repository)",
				},
			],
		});
	});

	it("an icon with no alt text, in a brand folder, is borderline", () => {
		const result = images(
			'# Gestagua\n\n<img src="custom_components/gestagua/brand/icon@2x.png" width="128">\n',
			withFiles("custom_components/gestagua/brand/icon@2x.png"),
		);
		expect(result.kind).toBe("borderline");
	});

	it("a logo in light and dark is two pictures that all look like one", () => {
		const result = images(
			"![a](images/readme/logo-black.png)\n![b](images/readme/logo-white.png)\n",
			withFiles("images/readme/logo-black.png", "images/readme/logo-white.png"),
		);
		expect(result).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("2 pictures all look like a logo"),
		});
	});

	it("a logo hosted elsewhere is borderline too", () => {
		const result = images("![x](https://example.com/assets/logo.png)\n");
		expect(result.kind).toBe("borderline");
	});

	it("badges beside a logo are not pictures: still borderline", () => {
		const result = images(
			"![build](https://img.shields.io/badge/build-passing-green)\n\n![x](assets/logo.png)\n",
			withFiles("assets/logo.png"),
		);
		expect(result.kind).toBe("borderline");
	});

	it("names three of many and counts the rest", () => {
		const names = ["a", "b", "c", "d", "e"].map((n) => `assets/icon-${n}.png`);
		const result = images(
			names.map((name) => `![x](${name})`).join("\n\n"),
			withFiles(...names),
		);
		expect(result).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining(
				"(assets/icon-a.png, assets/icon-b.png, assets/icon-c.png and 2 more)",
			),
		});
	});

	it("a logo beside a screenshot is met: the screenshot shows the project", () => {
		const result = images(
			"![logo](assets/logo.png)\n\n![the app](docs/shot.png)\n",
			withFiles("assets/logo.png", "docs/shot.png"),
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: "The README shows the project in 2 pictures.",
		});
	});

	it.each([
		["a screenshot kept in a folder called logo", "docs/logo/app-window.png"],
		["a screenshot named for its icon", "docs/icon-preview.png"],
		["a picture named for the project", "docs/chipsnitch.png"],
		["a numbered picture", "public/1.png"],
	])("%s is met", (_name, path) => {
		const result = images(`![x](${path})\n`, withFiles(path));
		expect(result.kind).toBe("met");
	});

	it("a logo beside a picture that is not in the repository says both: borderline, with the broken one named", () => {
		const result = images(
			"![a](assets/logo.png)\n\n![b](docs/gone.png)\n",
			withFiles("assets/logo.png"),
		);
		expect(result).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining(
				"1 image point at files that are not in the repository (docs/gone.png)",
			),
		});
	});

	it("a logo that is not in the repository is not met, as any missing picture is", () => {
		const result = images("![x](assets/logo.png)\n", withFiles());
		expect(result.kind).toBe("notMet");
	});

	it("a logo in a cut file list is as it was: met, with the caveat, since the file was not confirmed", () => {
		const result = images("![x](assets/logo.png)\n", {
			tree: read({ ...treeOf("README.md"), truncated: true }),
		});
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("could not all be confirmed"),
		});
	});
});

describe("README-DEMO-LINK", () => {
	const link = fullSubmission.playableUrl;
	const demo = (markdown: string, playableUrl = link) =>
		run("README-DEMO-LINK", {
			readme: readmeOf(markdown),
			submission: { ...fullSubmission, playableUrl },
		});

	it.each([
		["a Markdown link", `# T\n\n[Play](${link})\n`],
		["a pasted address", `# T\n\nPlay at ${link}\n`],
		[
			"an address without the scheme or slash",
			"# T\n\nPlay at o.github.io/r\n",
		],
		["an http link", "# T\n\n[Play](http://o.github.io/r/)\n"],
		["an HTML link", `<a href="${link}">Play</a>`],
	])("%s is met", (_, markdown) => {
		expect(demo(markdown)).toMatchObject({
			kind: "met",
			summary: "The README links to the Playable URL.",
			evidence: [{ label: "Playable URL", value: link }, { value: "yes" }],
		});
	});

	it("a README without the link is not met", () => {
		const result = demo("# T\n\nA small tool.\n");
		expect(result).toMatchObject({
			kind: "notMet",
			evidence: [{ value: link }, { label: "In the README", value: "no" }],
		});
	});

	describe("a registry page, named in a command instead of linked", () => {
		const docker = "https://hub.docker.com/r/ngc7331/derper";
		const npm = "https://www.npmjs.com/package/left-pad";
		const pypi = "https://pypi.org/project/my-tool/";
		const packagist = "https://packagist.org/packages/vendor/pkg";
		const sh = (command: string) => `# T\n\n\`\`\`sh\n${command}\n\`\`\`\n`;

		it.each([
			[
				"a Docker image",
				docker,
				"docker run -d ngc7331/derper:latest",
				"image",
			],
			["an npm package", npm, "npm i left-pad", "package"],
			["a PyPI package", pypi, "pip install my-tool", "package"],
			[
				"a Packagist package",
				packagist,
				"composer require vendor/pkg",
				"package",
			],
		])(
			"%s named in a command is met, with that command as evidence",
			(_, url, command, noun) => {
				expect(demo(sh(command), url)).toMatchObject({
					kind: "met",
					summary: `The README does not link to the Playable URL, but it names the ${noun} in a command, which is how a reader uses it.`,
					evidence: [
						{ label: "Playable URL", value: url },
						{ label: "In the README", value: `no link, the ${noun} is named` },
						{ label: "Command naming it", value: command },
					],
				});
			},
		);

		it("is still met by the link itself, with the evidence of a link", () => {
			expect(
				demo(`${sh("npm i left-pad")}\n[npm](${npm})\n`, npm),
			).toMatchObject({
				kind: "met",
				summary: "The README links to the Playable URL.",
				evidence: [{ value: npm }, { value: "yes" }],
			});
		});

		it.each([
			["a Docker image", docker, "The image ngc7331/derper is on Docker Hub."],
			["an npm package", npm, "It is published to npm as left-pad."],
			["a PyPI package", pypi, "Published on PyPI as my-tool."],
			[
				"a Packagist package",
				packagist,
				"Published on Packagist as vendor/pkg.",
			],
		])("%s named in running text alone is not met", (_, url, sentence) => {
			expect(demo(`# T\n\n${sentence}\n`, url)).toMatchObject({
				kind: "notMet",
				evidence: [{ value: url }, { label: "In the README", value: "no" }],
			});
		});

		it.each([
			["a Docker image", docker, "docker run -d other/derper"],
			["an npm package", npm, "npm i left-pad-extra"],
			["a PyPI package", pypi, "pip install other-tool"],
			["a Packagist package", packagist, "composer require vendor/other"],
		])(
			"%s with a different name in the command is not met",
			(_, url, command) => {
				expect(demo(sh(command), url).kind).toBe("notMet");
			},
		);

		it("does not look for a name when the Playable URL is a plain web page", () => {
			expect(demo(sh("npm i r"), "https://o.github.io/r/").kind).toBe("notMet");
		});
	});

	it("another page of the same site is not the Playable URL", () => {
		expect(demo("# T\n\nSee https://o.github.io/r/docs/\n").kind).toBe(
			"notMet",
		);
	});

	it("is not applicable without a Playable URL, or with one that is not an address", () => {
		expect(demo("# T\n\nA tool.", "")).toMatchObject({ kind: "notApplicable" });
		expect(demo("# T\n\nA tool.", "later")).toMatchObject({
			kind: "notApplicable",
		});
	});

	it("steps aside when there is no README", () => {
		const result = run("README-DEMO-LINK", {
			readme: failed({ reason: "not-found" }),
		});
		expect(result).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("README-PRESENT"),
		});
	});

	it("is unavailable when the README could not be read", () => {
		const result = run("README-DEMO-LINK", {
			readme: failed({ reason: "rate-limited" }),
		});
		expect(result).toMatchObject({ kind: "unavailable" });
	});
});
