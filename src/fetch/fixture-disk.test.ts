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

describe("fixtureFolder", () => {
	it("is a folder of the fixtures directory of the repository", () => {
		expect(fixturesRoot.replaceAll("\\", "/")).toMatch(/\/fixtures\/$/);
		expect(fixtureFolder("owner__repo").replaceAll("\\", "/")).toMatch(
			/\/fixtures\/owner__repo$/,
		);
	});
});
