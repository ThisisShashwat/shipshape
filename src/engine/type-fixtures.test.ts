import { describe, expect, it } from "vitest";
import { classifyUrl } from "../analyse/classify.ts";
import { summariseReadme } from "../analyse/readme.ts";
import { detectType } from "../analyse/type.ts";
import { fixtureFolder, loadFixture } from "../fetch/fixture-disk.ts";
import { githubClient } from "../fetch/github.ts";
import type { ProjectType } from "../model/project-type.ts";

/** What a first gather step reads for a recorded repository, without the manifests (they are not recorded). */
async function detectRecorded(slug: string) {
	const [owner = "", name = ""] = slug.split("__");
	const github = githubClient(await loadFixture(fixtureFolder(slug)));
	const repo = await github.getRepo(owner, name);
	if (!repo.ok) throw new Error(`${slug}: no repository fact`);
	const [tree, readme, languages] = await Promise.all([
		github.getTree(owner, name, repo.value.defaultBranch),
		github.getReadme(owner, name),
		github.getLanguages(owner, name),
	]);
	const readmeText = readme.ok ? readme.value.text : undefined;
	return detectType({
		playable: classifyUrl(repo.value.homepage ?? ""),
		repo: repo.value,
		...(tree.ok ? { tree: tree.value } : {}),
		...(languages.ok ? { languages: languages.value } : {}),
		...(readmeText === undefined
			? {}
			: { readmeText, readme: summariseReadme(readmeText) }),
	});
}

describe("detectType (recorded repositories)", () => {
	it.each<[string, ProjectType[], string]>([
		["Durburz__interphase", ["hardware"], "a KiCad board and its topics"],
		[
			"ramazancetinkaya__snake-game",
			["game-web"],
			"a web game, not a plain site",
		],
		[
			"pod4g__hiper",
			["cli"],
			"a topic and flagged commands (the bin entry is in a manifest that was not recorded)",
		],
		["ednanf__react-swiftstacks", ["library"], "a topic and an index file"],
		[
			"SydX-pages__tuido",
			[],
			"a Python tool with nothing that proves it: the person is asked",
		],
		[
			"Yogesh-9680__Todo-app",
			[],
			"no manifest was read, so nothing proves it: the person is asked",
		],
		[
			"FIXITPIXEL__Trendify",
			[],
			"a Java project with a Create React App README",
		],
	])("%s is %j (%s)", async (slug, expected) => {
		expect((await detectRecorded(slug)).types).toEqual(expected);
	});

	it("is confident about the KiCad board and unsure about the Python tool", async () => {
		expect((await detectRecorded("Durburz__interphase")).confidence).toBe(
			"high",
		);
		expect((await detectRecorded("SydX-pages__tuido")).confidence).toBe("low");
	});
});
