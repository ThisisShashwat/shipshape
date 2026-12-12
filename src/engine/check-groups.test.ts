// How `checkSubmission` gets the checks of the project's types: the files of checks (see
// src/checks/types/index.ts) are fetched as soon as the types are known, a file that cannot be
// fetched fails the check, and a project that needs none fetches none.
import { afterEach, describe, expect, it, vi } from "vitest";
import { EngineLoadError } from "../checks/once-loaded.ts";
import { checkGroups } from "../checks/types/index.ts";
import {
	fixtureFolder,
	imagesFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { commitsUrl, repoUrl } from "../fetch/github-urls.ts";
import type { Submission } from "../model/submission.ts";
import { checkSubmission } from "./check.ts";

const options = {
	toolVersion: "0.0.0-test",
	now: () => new Date("2026-12-12T12:00:00Z"),
};

// hiper is a command line tool, so the checks of the packages group decide its rules.
const hiper: Submission = {
	codeUrl: "https://github.com/pod4g/hiper",
	playableUrl: "https://www.npmjs.com/package/hiper",
};

const packages = checkGroups.find((group) => group.id === "packages");
if (!packages) throw new Error("the registry has no packages group");

const recorded = () =>
	loadFixtures([
		fixtureFolder("pod4g__hiper"),
		pagesFolder,
		imagesFolder,
		registriesFolder,
	]);

describe("checkSubmission and the files of checks", () => {
	afterEach(() => vi.restoreAllMocks());

	it("fetches the checks of the detected types as soon as they are known, before the reads that the types decide", async () => {
		const transport = await recorded();
		const load = packages.load;
		const asked: string[][] = [];
		vi.spyOn(packages, "load").mockImplementation(() => {
			asked.push([...transport.requested]);
			return load();
		});
		await checkSubmission(hiper, transport, options);
		expect(asked.length).toBeGreaterThan(0);
		expect(asked[0]).toContain(repoUrl("pod4g", "hiper"));
		expect(asked[0]).not.toContain(commitsUrl("pod4g", "hiper"));
		expect(transport.requested).toContain(commitsUrl("pod4g", "hiper"));
	});

	it("fails with an EngineLoadError, and makes no report, when the checks of the project's type cannot be fetched", async () => {
		vi.spyOn(packages, "load").mockRejectedValue(
			new EngineLoadError(new Error("offline")),
		);
		await expect(
			checkSubmission(hiper, await recorded(), options),
		).rejects.toBeInstanceOf(EngineLoadError);
	});

	it("fetches nothing for a project of a type that needs no file of checks", async () => {
		const load = vi.spyOn(packages, "load");
		await checkSubmission(
			{ ...hiper, types: ["web-app"] },
			await recorded(),
			options,
		);
		expect(load).not.toHaveBeenCalled();
	});
});
