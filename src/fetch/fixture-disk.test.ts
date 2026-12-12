// The folder built here is synthetic: a tiny index written by the test, under the ignored .tmp folder.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import type { FixtureMeta, Recorded } from "./fixture.ts";
import {
	fixtureFolder,
	fixturesRoot,
	loadFixture,
	loadFixtures,
	readFixtureMeta,
} from "./fixture-disk.ts";

const folder = join(
	fileURLToPath(new URL("../../.tmp/", import.meta.url)),
	"synthetic-fixture",
);

const recorded: Recorded = {
	url: "https://api.github.com/repos/someone/thing",
	status: 200,
	headers: { "content-type": "application/json" },
	body: '{"name":"thing"}',
};

const meta: FixtureMeta = {
	repository: "someone/thing",
	license: "MIT",
	recordedAt: "2026-12-12T00:00:00.000Z",
	trimmed: [],
};

beforeAll(async () => {
	await mkdir(folder, { recursive: true });
	await writeFile(join(folder, "repo.json"), JSON.stringify(recorded));
	await writeFile(
		join(folder, "index.json"),
		JSON.stringify({ [recorded.url]: "repo.json" }),
	);
	await writeFile(join(folder, "meta.json"), JSON.stringify(meta));
});

describe("loadFixture", () => {
	it("answers from the files of a folder", async () => {
		const fixture = await loadFixture(folder);
		const result = await fixture.get(recorded.url);
		expect(result).toMatchObject({
			readable: true,
			status: 200,
			body: '{"name":"thing"}',
		});
		expect(fixture.kind).toBe("node");
	});

	it("fails loudly on a request that is not in the index", async () => {
		const fixture = await loadFixture(folder, "browser");
		await expect(
			fixture.get("https://api.github.com/repos/someone/other"),
		).rejects.toThrow("no recorded response");
		expect(fixture.kind).toBe("browser");
	});

	it("reads the meta file", async () => {
		expect(await readFixtureMeta(folder)).toEqual(meta);
	});
});

describe("loadFixtures", () => {
	const other = `${folder}-other`;
	const second: Recorded = {
		url: "https://example.com/page",
		status: 404,
		headers: {},
		body: "gone",
	};
	const duplicate: Recorded = { ...recorded, body: '{"name":"other"}' };

	beforeAll(async () => {
		await mkdir(other, { recursive: true });
		await writeFile(join(other, "a.json"), JSON.stringify(second));
		await writeFile(join(other, "b.json"), JSON.stringify(duplicate));
		await writeFile(
			join(other, "index.json"),
			JSON.stringify({ [second.url]: "a.json", [recorded.url]: "b.json" }),
		);
	});

	it("answers from every folder", async () => {
		const fixture = await loadFixtures([folder, other]);
		expect(await fixture.get(second.url)).toMatchObject({ status: 404 });
		expect(await fixture.get(recorded.url)).toMatchObject({ status: 200 });
	});

	it("answers an address recorded twice from the first folder", async () => {
		const fixture = await loadFixtures([folder, other]);
		const result = await fixture.get(recorded.url);
		expect(result.readable && result.body).toBe('{"name":"thing"}');
		const reversed = await loadFixtures([other, folder]);
		const again = await reversed.get(recorded.url);
		expect(again.readable && again.body).toBe('{"name":"other"}');
	});

	it("still fails loudly on an address no folder has, and keeps the kind", async () => {
		const fixture = await loadFixtures([folder, other], "browser");
		await expect(fixture.get("https://example.com/none")).rejects.toThrow(
			"no recorded response",
		);
		expect(fixture.kind).toBe("browser");
	});
});

describe("fixtureFolder", () => {
	it("is a folder of the fixtures directory of the repository", () => {
		expect(fixturesRoot.replaceAll("\\", "/")).toMatch(/\/fixtures\/$/);
		expect(fixtureFolder("owner__repo").replaceAll("\\", "/")).toMatch(
			/\/fixtures\/owner__repo$/,
		);
	});
});
