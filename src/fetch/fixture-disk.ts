import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
	type FixtureIndex,
	type FixtureMeta,
	FixtureTransport,
} from "./fixture.ts";

/** The `fixtures/` folder of this repository. */
export const fixturesRoot = fileURLToPath(
	new URL("../../fixtures/", import.meta.url),
);

/** The folder of a recorded project: `fixtureFolder("owner__repo")`. */
export function fixtureFolder(slug: string): string {
	return join(fixturesRoot, slug);
}

async function readJson<T>(file: string): Promise<T> {
	return JSON.parse(await readFile(file, "utf8")) as T;
}

/** A `FixtureTransport` over a fixture folder. Files are read when a request asks for them. */
export async function loadFixture(
	folder: string,
	kind: "browser" | "node" = "node",
): Promise<FixtureTransport> {
	const index = await readJson<FixtureIndex>(join(folder, "index.json"));
	return new FixtureTransport(
		index,
		(file) => readFile(join(folder, file), "utf8"),
		kind,
	);
}

export function readFixtureMeta(folder: string): Promise<FixtureMeta> {
	return readJson<FixtureMeta>(join(folder, "meta.json"));
}
