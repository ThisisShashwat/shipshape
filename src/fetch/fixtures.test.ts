// Checks the recorded fixtures themselves: that each is complete, permissively licensed, listed in
// fixtures/NOTICE.md, and holds no credential or header outside the allow-list.
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { FixtureIndex, Recorded } from "./fixture.ts";
import {
	fixtureFolder,
	fixturesRoot,
	loadFixture,
	readFixtureMeta,
} from "./fixture-disk.ts";
import {
	commitsUrl,
	languagesUrl,
	readmeUrl,
	releasesUrl,
	repoUrl,
	treeUrl,
} from "./github-urls.ts";

const permissive = [
	"MIT",
	"Apache-2.0",
	"BSD-2-Clause",
	"BSD-3-Clause",
	"ISC",
	"Unlicense",
	"CC0-1.0",
];

const folders = (await readdir(fixturesRoot, { withFileTypes: true }))
	.filter((entry) => entry.isDirectory())
	.map((entry) => entry.name)
	.sort();

const notice = await readFile(join(fixturesRoot, "NOTICE.md"), "utf8");
const listed = [...notice.matchAll(/^\| `([^`]+)` \|/gm)]
	.map((match) => match[1] ?? "")
	.sort();

function headerAllowed(name: string): boolean {
	return (
		["content-type", "link", "etag"].includes(name) ||
		name.startsWith("x-ratelimit-")
	);
}

describe("fixtures", () => {
	it("are exactly the folders listed in NOTICE.md, and there are at least three", () => {
		expect(folders).toEqual(listed);
		expect(folders.length).toBeGreaterThanOrEqual(3);
	});

	it("mention each project's copyright and the permission notice in NOTICE.md", () => {
		expect(notice).toContain("Permission is hereby granted, free of charge");
		for (const folder of folders) {
			const meta = folder.replace("__", "/");
			expect(notice, meta).toContain(`[${meta}](https://github.com/${meta})`);
			expect(notice, meta).toContain(`- ${meta}: Copyright (c)`);
		}
	});

	describe.each(folders)("%s", (folder) => {
		const path = fixtureFolder(folder);

		it("has a meta file naming its repository, a permissive license and the date", async () => {
			const meta = await readFixtureMeta(path);
			expect(meta.repository).toBe(folder.replace("__", "/"));
			expect(permissive).toContain(meta.license);
			expect(meta.recordedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
			expect(Array.isArray(meta.trimmed)).toBe(true);
		});

		it("has an index whose files all exist, match their key, and use only allowed headers", async () => {
			const index = JSON.parse(
				await readFile(join(path, "index.json"), "utf8"),
			) as FixtureIndex;
			const [owner, repo] = folder.split("__");
			expect(Object.keys(index).length).toBeGreaterThanOrEqual(6);
			for (const [url, file] of Object.entries(index)) {
				// A `11-submodule-*` recording is the public metadata of a repository that this
				// repository's `.gitmodules` names, kept so a submodule's visibility can be checked.
				const ofThisRepository =
					url.startsWith(`https://api.github.com/repos/${owner}/${repo}`) ||
					url.startsWith(
						`https://raw.githubusercontent.com/${owner}/${repo}/`,
					) ||
					(file.startsWith("11-submodule-") &&
						/^https:\/\/api\.github\.com\/repos\/[^/]+\/[^/]+$/.test(url));
				expect(ofThisRepository, url).toBe(true);
				const recorded = JSON.parse(
					await readFile(join(path, file), "utf8"),
				) as Recorded;
				expect(recorded.url, file).toBe(url);
				expect(Number.isInteger(recorded.status), file).toBe(true);
				for (const name of Object.keys(recorded.headers)) {
					expect(headerAllowed(name), `${file}: ${name}`).toBe(true);
				}
			}
		});

		it("answers every address the GitHub URL builders produce for a full check", async () => {
			const [owner = "", repo = ""] = folder.split("__");
			const fixture = await loadFixture(path);
			const info = await fixture.get(repoUrl(owner, repo));
			const branch = info.readable
				? (JSON.parse(info.body) as { default_branch: string }).default_branch
				: "";
			const urls = [
				treeUrl(owner, repo, branch),
				readmeUrl(owner, repo),
				languagesUrl(owner, repo),
				commitsUrl(owner, repo),
				releasesUrl(owner, repo),
			];
			for (const url of urls) {
				const result = await fixture.get(url);
				expect(result.readable && result.status, url).toBe(200);
			}
			expect(fixture.unrecorded).toEqual([]);
		});

		it("lists every file of the folder in the index", async () => {
			const index = JSON.parse(
				await readFile(join(path, "index.json"), "utf8"),
			) as FixtureIndex;
			const files = (await readdir(path)).filter(
				(name) => name !== "index.json" && name !== "meta.json",
			);
			expect(files.sort()).toEqual(Object.values(index).sort());
		});

		it("holds no token, credential or cookie", async () => {
			for (const name of await readdir(path)) {
				const text = await readFile(join(path, name), "utf8");
				expect(text, name).not.toMatch(
					/ghp_[A-Za-z0-9]{20}|github_pat_|gho_[A-Za-z0-9]{20}|ghs_[A-Za-z0-9]{20}/,
				);
				expect(text.toLowerCase(), name).not.toContain('"authorization"');
				expect(text.toLowerCase(), name).not.toContain('"set-cookie"');
			}
		});
	});
});
