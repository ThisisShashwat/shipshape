// Checks the recorded fixtures themselves: that each is complete, permissively licensed, listed in
// fixtures/NOTICE.md, and holds no credential or header outside the allow-list.
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { FixtureIndex, Recorded } from "./fixture.ts";
import {
	fixtureFolder,
	fixturesRoot,
	imagesFolder,
	loadFixture,
	loadFixtures,
	pagesFolder,
	readFixtureMeta,
	registriesFolder,
	standingsFolder,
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

// `pages`, `images`, `registries` and `standings` are not repositories: they hold recorded web pages, images, registry answers and answers about a link, and have their own tests below.
const notRepositories = ["pages", "images", "registries", "standings"];
const folders = (await readdir(fixturesRoot, { withFileTypes: true }))
	.filter(
		(entry) => entry.isDirectory() && !notRepositories.includes(entry.name),
	)
	.map((entry) => entry.name)
	.sort();

const notice = await readFile(join(fixturesRoot, "NOTICE.md"), "utf8");
const listed = [...notice.matchAll(/^\| `([^`]+)` \|/gm)]
	.map((match) => match[1] ?? "")
	.sort();

// One recording is this project's own repository, which has no license: its meta.json says `own`.
const own = new Set<string>();
for (const folder of folders) {
	if ((await readFixtureMeta(fixtureFolder(folder))).own) own.add(folder);
}

function headerAllowed(name: string): boolean {
	return (
		[
			"content-type",
			"link",
			"etag",
			// Paging and the rate limit of GitLab and Codeberg (`scripts/record-headers.ts`).
			"x-next-page",
			"x-prev-page",
			"x-page",
			"x-per-page",
			"x-total",
			"x-total-pages",
			"x-total-count",
			"ratelimit",
			"ratelimit-policy",
		].includes(name) ||
		name.startsWith("x-ratelimit-") ||
		name.startsWith("ratelimit-")
	);
}

/** A folder of a project on another host is named `<host>__<owner>__<name>` (a GitHub one `<owner>__<name>`, whose owner has no dot). */
const isHosted = (folder: string): boolean =>
	/^[a-z0-9-]+(\.[a-z0-9-]+)+__/.test(folder);

/** The repository a folder holds, as `meta.json` and NOTICE.md write it. */
const repositoryOf = (folder: string): string =>
	isHosted(folder) ? folder.split("__").join("/") : folder.replace("__", "/");

/** Where a person can see the repository. */
const pageOf = (folder: string): string =>
	isHosted(folder)
		? `https://${repositoryOf(folder)}`
		: `https://github.com/${repositoryOf(folder)}`;

/** The start of every address of the host's API that a recording of this repository answers. */
function apiPrefixOf(folder: string): string | undefined {
	const [host = "", ...parts] = folder.split("__");
	const path = parts.join("/");
	if (host === "gitlab.com") {
		return `https://gitlab.com/api/v4/projects/${encodeURIComponent(path)}`;
	}
	if (host === "codeberg.org")
		return `https://codeberg.org/api/v1/repos/${path}`;
	return undefined;
}

describe("fixtures", () => {
	it("are exactly the folders listed in NOTICE.md, and there are at least three", () => {
		expect(folders).toEqual(listed);
		expect(folders.length).toBeGreaterThanOrEqual(3);
	});

	it("mention each project's copyright and the permission notice in NOTICE.md", () => {
		expect(notice).toContain("Permission is hereby granted, free of charge");
		for (const folder of folders) {
			const meta = repositoryOf(folder);
			expect(notice, meta).toContain(`[${meta}](${pageOf(folder)})`);
			if (!own.has(folder)) {
				expect(notice.toLowerCase(), meta).toContain(
					`- ${meta}: copyright (c)`.toLowerCase(),
				);
			}
		}
	});

	it("keep of the commits of the own recording only a hash, two dates and a message", async () => {
		const path = fixtureFolder("ThisisShashwat__shipshape");
		const meta = await readFixtureMeta(path);
		expect(meta.reduced?.slice(0, 3)).toEqual([
			"05-commits-first.json",
			"06-commits-last.json",
			"07-commit-oldest.json",
		]);
		// `scripts/record-changes.ts` added the detail of the newest ten commits, cut the same way.
		expect(meta.reduced?.slice(3)).toEqual(
			Array.from({ length: 10 }, (_, i) => {
				return `13-commit-${String(i + 1).padStart(2, "0")}.json`;
			}),
		);
		for (const file of meta.reduced ?? []) {
			const recorded = JSON.parse(
				await readFile(join(path, file), "utf8"),
			) as Recorded;
			const parsed = JSON.parse(recorded.body ?? "null") as unknown;
			const commits = (Array.isArray(parsed) ? parsed : [parsed]) as {
				commit: Record<string, unknown>;
			}[];
			expect(commits.length, file).toBeGreaterThan(0);
			for (const item of commits) {
				expect(Object.keys(item).sort(), file).toEqual(
					expect.arrayContaining(["commit", "sha"]),
				);
				expect(
					Object.keys(item).filter(
						(key) => !["commit", "sha", "files"].includes(key),
					),
					file,
				).toEqual([]);
				expect(Object.keys(item.commit).sort(), file).toEqual([
					"author",
					"committer",
					"message",
				]);
				expect(item.commit.author, file).toEqual({
					date: expect.stringMatching(/^\d{4}-\d\d-\d\dT/),
				});
			}
		}
	});

	it("allow no license only for this project's own repository, and say so in NOTICE.md", () => {
		expect([...own]).toEqual(["ThisisShashwat__shipshape"]);
		expect(notice).toMatch(
			/\| `ThisisShashwat__shipshape` \|[^\n]*\| none \(the project's own files\) \|/,
		);
	});

	describe.each(folders)("%s", (folder) => {
		const path = fixtureFolder(folder);

		it("has a meta file naming its repository, a permissive license and the date", async () => {
			const meta = await readFixtureMeta(path);
			expect(meta.repository).toBe(repositoryOf(folder));
			if (meta.own) {
				expect(meta.license).toBe("none");
			} else {
				expect(permissive).toContain(meta.license);
			}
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
				// A `12-picture-*` recording is how a picture the README shows from a web address answered
				// (`scripts/record-readme-pictures.ts`), kept so that a check of the recorded project loads it.
				const hostPrefix = apiPrefixOf(folder);
				const ofThisRepository =
					(hostPrefix !== undefined && url.startsWith(hostPrefix)) ||
					url.startsWith(`https://api.github.com/repos/${owner}/${repo}`) ||
					url.startsWith(
						`https://raw.githubusercontent.com/${owner}/${repo}/`,
					) ||
					(file.startsWith("11-submodule-") &&
						/^https:\/\/api\.github\.com\/repos\/[^/]+\/[^/]+$/.test(url)) ||
					(file.startsWith("12-picture-") && /^https?:\/\//.test(url));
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

		// A project on another host is read by its own client: its integration test answers the same.
		it.skipIf(isHosted(folder))(
			"answers every address the GitHub URL builders produce for a full check",
			async () => {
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
			},
		);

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

// The recorded web pages: how real public sites answered a Playable URL (see fixtures/NOTICE.md).
describe("recorded pages", () => {
	const path = pagesFolder;
	const allowedHeaders = [
		"content-type",
		"server",
		"cf-mitigated",
		"x-vercel-mitigated",
		"x-amzn-waf-action",
		"retry-after",
		"www-authenticate",
	];
	type PagesMeta = {
		pages: {
			file: string;
			url: string;
			recordedAt: string;
			originalCharacters?: number;
			keptCharacters?: number;
		}[];
	};

	it("have an index whose files exist, match their key and keep only the allowed headers", async () => {
		const index = JSON.parse(
			await readFile(join(path, "index.json"), "utf8"),
		) as FixtureIndex;
		expect(Object.keys(index).length).toBeGreaterThanOrEqual(4);
		for (const [url, file] of Object.entries(index)) {
			const recorded = JSON.parse(
				await readFile(join(path, file), "utf8"),
			) as Recorded;
			expect(recorded.url, file).toBe(url);
			expect(Number.isInteger(recorded.status), file).toBe(true);
			for (const name of Object.keys(recorded.headers)) {
				expect(allowedHeaders, `${file}: ${name}`).toContain(name);
			}
			if (recorded.redirects?.length) {
				expect(recorded.finalUrl, file).toBeDefined();
			}
		}
	});

	it("list every file of the folder in the index and in meta.json, with what was cut", async () => {
		const index = JSON.parse(
			await readFile(join(path, "index.json"), "utf8"),
		) as FixtureIndex;
		const meta = JSON.parse(
			await readFile(join(path, "meta.json"), "utf8"),
		) as PagesMeta;
		const files = (await readdir(path)).filter(
			(name) => name !== "index.json" && name !== "meta.json",
		);
		expect(files.sort()).toEqual(Object.values(index).sort());
		expect(meta.pages.map((page) => page.file).sort()).toEqual(files.sort());
		for (const page of meta.pages) {
			expect(index[page.url], page.url).toBe(page.file);
			const recorded = JSON.parse(
				await readFile(join(path, page.file), "utf8"),
			) as Recorded;
			expect(Boolean(recorded.truncated), page.file).toBe(
				page.keptCharacters !== undefined,
			);
			if (page.keptCharacters !== undefined) {
				expect(recorded.body?.length, page.file).toBe(page.keptCharacters);
				expect(page.originalCharacters, page.file).toBeGreaterThan(
					page.keptCharacters,
				);
			}
		}
	});

	it("hold no token, credential or cookie", async () => {
		for (const name of await readdir(path)) {
			const text = (await readFile(join(path, name), "utf8")).toLowerCase();
			expect(text, name).not.toMatch(
				/ghp_[a-z0-9]{20}|github_pat_|gho_[a-z0-9]{20}|ghs_[a-z0-9]{20}/,
			);
			expect(text, name).not.toContain('"authorization"');
			expect(text, name).not.toContain('"set-cookie"');
			expect(text, name).not.toContain("__cf_chl_tk");
		}
	});

	it("are listed in NOTICE.md, which names the one page that is a project's own", () => {
		expect(notice).toContain("fixtures/pages");
		expect(notice).toContain("ramazancetinkaya.github.io/snake-game");
	});

	it("answer through loadFixtures, a probe and a page read alike", async () => {
		const fixture = await loadFixtures([pagesFolder]);
		const url = "http://ramazancetinkaya.github.io/snake-game";
		const probe = await fixture.probe(url);
		expect(probe).toMatchObject({
			readable: true,
			status: 200,
			url: "https://ramazancetinkaya.github.io/snake-game/",
		});
		const page = await fixture.get(url);
		expect(page.readable && page.redirects.map((hop) => hop.status)).toEqual([
			301, 301,
		]);
	});
});

// The recorded registry answers: how npm, PyPI, crates.io and the like answered for a name (see fixtures/NOTICE.md).
describe("recorded registry answers", () => {
	type RegistriesMeta = {
		entries: {
			file: string;
			service: string;
			name: string;
			url: string;
			status: number;
			recordedAt: string;
			kept?: string[];
		}[];
	};
	const readIndex = async () =>
		JSON.parse(
			await readFile(join(registriesFolder, "index.json"), "utf8"),
		) as FixtureIndex;
	const readMeta = async () =>
		JSON.parse(
			await readFile(join(registriesFolder, "meta.json"), "utf8"),
		) as RegistriesMeta;

	it("have an index whose files exist, match their key and keep only a content type and retry-after", async () => {
		const index = await readIndex();
		expect(Object.keys(index).length).toBeGreaterThanOrEqual(12);
		for (const [url, file] of Object.entries(index)) {
			const recorded = JSON.parse(
				await readFile(join(registriesFolder, file), "utf8"),
			) as Recorded;
			expect(recorded.url, file).toBe(url);
			expect([200, 404], file).toContain(recorded.status);
			for (const name of Object.keys(recorded.headers)) {
				expect(["content-type", "retry-after"], `${file}: ${name}`).toContain(
					name,
				);
			}
		}
	});

	it("list every file in meta.json, and every 200 says which fields were kept", async () => {
		const index = await readIndex();
		const meta = await readMeta();
		const files = (await readdir(registriesFolder)).filter(
			(name) => name !== "index.json" && name !== "meta.json",
		);
		expect(files.sort()).toEqual(Object.values(index).sort());
		expect(meta.entries.map((entry) => entry.file).sort()).toEqual(
			files.sort(),
		);
		for (const entry of meta.entries) {
			expect(Boolean(entry.kept), entry.file).toBe(entry.status === 200);
			expect(entry.recordedAt, entry.file).toMatch(/^\d{4}-\d\d-\d\dT/);
		}
	});

	it("cover every service, an entry that exists and one that does not", async () => {
		const { entries } = await readMeta();
		for (const service of [
			"npm",
			"pypi",
			"crates",
			"firefox-addons",
			"modrinth",
			"docker-hub",
		]) {
			const statuses = entries
				.filter((entry) => entry.service === service)
				.map((entry) => entry.status);
			expect(statuses, service).toContain(200);
			expect(statuses, service).toContain(404);
		}
	});

	it("hold no token, credential, cookie or long text", async () => {
		for (const name of await readdir(registriesFolder)) {
			const text = await readFile(join(registriesFolder, name), "utf8");
			expect(text.toLowerCase(), name).not.toContain('"authorization"');
			expect(text.toLowerCase(), name).not.toContain('"set-cookie"');
			expect(text.length, name).toBeLessThan(5000);
		}
	});

	it("are listed in NOTICE.md", () => {
		expect(notice).toContain("fixtures/registries");
	});

	it("answer through loadFixtures: a package, and a package that is not there", async () => {
		const fixture = await loadFixtures([registriesFolder]);
		const found = await fixture.get("https://registry.npmjs.org/hiper/latest");
		expect(found.readable && found.status).toBe(200);
		const missing = await fixture.get(
			"https://registry.npmjs.org/shipshape-fixture-no-such-package/latest",
		);
		expect(missing.readable && missing.status).toBe(404);
	});
});

// The recorded answers about a link: TestFlight, Apple's lookup, Google Play and Discord (see fixtures/NOTICE.md).
describe("recorded answers about a link", () => {
	type StandingsMeta = {
		entries: {
			file: string;
			service: string;
			id: string;
			page: string;
			status: number;
			recordedAt: string;
			reduced?: true;
		}[];
	};
	const readIndex = async () =>
		JSON.parse(
			await readFile(join(standingsFolder, "index.json"), "utf8"),
		) as FixtureIndex;
	const readMeta = async () =>
		JSON.parse(
			await readFile(join(standingsFolder, "meta.json"), "utf8"),
		) as StandingsMeta;

	it("have an index whose files exist, match their key and keep only a content type and retry-after", async () => {
		const index = await readIndex();
		expect(Object.keys(index).length).toBeGreaterThanOrEqual(13);
		for (const [url, file] of Object.entries(index)) {
			const recorded = JSON.parse(
				await readFile(join(standingsFolder, file), "utf8"),
			) as Recorded;
			expect(recorded.url, file).toBe(url);
			// Steam answers an id with no item with a 500.
			expect([200, 404, 500], file).toContain(recorded.status);
			for (const name of Object.keys(recorded.headers)) {
				expect(["content-type", "retry-after"], `${file}: ${name}`).toContain(
					name,
				);
			}
		}
	});

	it("list every file in meta.json, and every 200 says it was cut to what the reader uses", async () => {
		const index = await readIndex();
		const meta = await readMeta();
		const files = (await readdir(standingsFolder)).filter(
			(name) => name !== "index.json" && name !== "meta.json",
		);
		expect(files.sort()).toEqual(Object.values(index).sort());
		expect(meta.entries.map((entry) => entry.file).sort()).toEqual(
			files.sort(),
		);
		for (const entry of meta.entries) {
			// An answer that is not a 200 is short and kept whole, except a page of the services only the command line asks, which is cut to its title.
			if (entry.status === 200) expect(entry.reduced, entry.file).toBe(true);
			expect(entry.recordedAt, entry.file).toMatch(/^\d{4}-\d\d-\d\dT/);
		}
	});

	it("cover every service with at least two answers (what each decides is tested in standing-fixtures.test.ts)", async () => {
		const { entries } = await readMeta();
		for (const service of [
			"testflight",
			"app-store",
			"play-store",
			"discord-invite",
			"chrome-web-store",
			"steam-workshop",
			"roblox",
		]) {
			expect(
				entries.filter((entry) => entry.service === service).length,
				service,
			).toBeGreaterThanOrEqual(2);
		}
	});

	it("hold no token, credential, cookie, person or long text", async () => {
		for (const name of await readdir(standingsFolder)) {
			const text = await readFile(join(standingsFolder, name), "utf8");
			expect(text.toLowerCase(), name).not.toContain('"authorization"');
			expect(text.toLowerCase(), name).not.toContain('"set-cookie"');
			expect(text.toLowerCase(), name).not.toContain('"inviter"');
			// An answer is short; the list of what was recorded grows with every answer.
			if (name !== "meta.json") expect(text.length, name).toBeLessThan(5000);
		}
	});

	it("are listed in NOTICE.md", () => {
		expect(notice).toContain("fixtures/standings");
	});

	it("answer through loadFixtures: a beta, and a code that is not there", async () => {
		const fixture = await loadFixtures([standingsFolder]);
		const found = await fixture.get(
			"https://testflight.apple.com/join/1Arf1UKR",
		);
		expect(found.readable && found.status).toBe(200);
		const missing = await fixture.get(
			"https://testflight.apple.com/join/ZZZZZZZZ",
		);
		expect(missing.readable && missing.status).toBe(404);
	});
});

// The recorded images: real bytes that screenshot links answered with (see fixtures/NOTICE.md).
describe("recorded images", () => {
	type ImagesMeta = {
		images: { file: string; url: string; recordedAt: string; bytes: number }[];
	};
	const readIndex = async () =>
		JSON.parse(
			await readFile(join(imagesFolder, "index.json"), "utf8"),
		) as FixtureIndex;

	it("have an index whose files exist, match their key and keep only a content type", async () => {
		const index = await readIndex();
		expect(Object.keys(index).length).toBeGreaterThanOrEqual(2);
		for (const [url, file] of Object.entries(index)) {
			const recorded = JSON.parse(
				await readFile(join(imagesFolder, file), "utf8"),
			) as Recorded;
			expect(recorded.url, file).toBe(url);
			expect(recorded.status, file).toBe(200);
			expect(Object.keys(recorded.headers), file).toEqual(["content-type"]);
			expect(recorded.bodyBase64, file).toBeTruthy();
		}
	});

	it("list every file in meta.json with the exact number of bytes", async () => {
		const index = await readIndex();
		const meta = JSON.parse(
			await readFile(join(imagesFolder, "meta.json"), "utf8"),
		) as ImagesMeta;
		const files = (await readdir(imagesFolder)).filter(
			(name) => name !== "index.json" && name !== "meta.json",
		);
		expect(files.sort()).toEqual(Object.values(index).sort());
		expect(meta.images.map((image) => image.file).sort()).toEqual(files.sort());
		for (const image of meta.images) {
			const recorded = JSON.parse(
				await readFile(join(imagesFolder, image.file), "utf8"),
			) as Recorded;
			const bytes = Buffer.from(recorded.bodyBase64 ?? "", "base64");
			expect(bytes.length, image.file).toBe(image.bytes);
			expect(bytes.length, image.file).toBeLessThanOrEqual(150_000);
		}
	});

	it("are listed in NOTICE.md with the repository they came from", () => {
		expect(notice).toContain("fixtures/images");
		expect(notice).toContain("Durburz/interphase");
	});

	it("answer loadImage with the recorded bytes and content type", async () => {
		const fixture = await loadFixtures([imagesFolder]);
		const url =
			"https://raw.githubusercontent.com/Durburz/interphase/master/layout.png";
		const image = await fixture.loadImage(url);
		expect(image).toMatchObject({
			kind: "bytes",
			status: 200,
			contentType: "image/png",
		});
		expect(image.kind === "bytes" && image.bytes.length).toBe(18781);
	});
});
