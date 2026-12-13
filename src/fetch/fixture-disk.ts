import { readFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
	type FixtureIndex,
	type FixtureMeta,
	FixtureTransport,
} from "./fixture.ts";

/**
 * The `fixtures/` folder of this repository, with a closing separator. Worked out from this file's
 * own path, not with `new URL(..., import.meta.url)`: a DOM test environment replaces `URL` with one
 * that resolves a relative address against the page, not against the file.
 */
export const fixturesRoot = `${resolve(dirname(fileURLToPath(import.meta.url)), "../../fixtures")}${sep}`;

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

/** The folder of recorded web pages (`fixtures/pages`): how real public sites answered a Playable URL. */
export const pagesFolder = join(fixturesRoot, "pages");

/** The folder of recorded images (`fixtures/images`): real bytes a screenshot link answered with. */
export const imagesFolder = join(fixturesRoot, "images");

/** The folder of recorded registry answers (`fixtures/registries`): how npm, PyPI, crates.io and the like answered for a name. */
export const registriesFolder = join(fixturesRoot, "registries");

/** The folder of recorded answers of TestFlight, Apple's lookup, Google Play and Discord about a link (`fixtures/standings`). */
export const standingsFolder = join(fixturesRoot, "standings");

/**
 * One `FixtureTransport` over several fixture folders, as when a test checks a recorded repository
 * whose Playable URL is a recorded page. An address recorded in more than one folder is answered
 * from the first.
 */
export async function loadFixtures(
	folders: readonly string[],
	kind: "browser" | "node" = "node",
): Promise<FixtureTransport> {
	const merged: FixtureIndex = {};
	for (const folder of folders) {
		const index = await readJson<FixtureIndex>(join(folder, "index.json"));
		for (const [url, file] of Object.entries(index)) {
			merged[url] ??= join(folder, file);
		}
	}
	return new FixtureTransport(merged, (path) => readFile(path, "utf8"), kind);
}

export function readFixtureMeta(folder: string): Promise<FixtureMeta> {
	return readJson<FixtureMeta>(join(folder, "meta.json"));
}
