// Records how the pictures a README shows from a web address answered, into the folder of that
// repository's fixture, so that a check of the recorded project loads them from the recording.
//
//   node scripts/record-readme-pictures.ts <owner__repo>...
//
// It reads the README already recorded in the fixture, picks the pictures a check would load
// (`picturesToLoad`) and loads each once with the Node transport. A picture that answered is kept
// whole, as base64 (one over 150 kB is refused, to keep the repository small); one that did not
// answer is kept as the failure the transport reported. A signed address a host redirects to keeps
// no query: it carries a token that expires within minutes. Not part of the test suite.
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { summariseReadme } from "../src/analyse/readme.ts";
import { picturesToLoad } from "../src/analyse/readme-pictures.ts";
import { readShotLink } from "../src/analyse/screenshot-link.ts";
import type {
	FixtureIndex,
	FixtureMeta,
	Recorded,
} from "../src/fetch/fixture.ts";
import { readmeUrl } from "../src/fetch/github-urls.ts";
import { nodeTransport } from "../src/fetch/node.ts";

const largestBytes = 150_000;

async function readJson<T>(file: string): Promise<T> {
	return JSON.parse(await readFile(file, "utf8")) as T;
}

async function writeJson(file: string, value: unknown): Promise<void> {
	await writeFile(file, `${JSON.stringify(value, null, 2)}\n`);
}

/** The address a check asks for: the link as the screenshot reader normalises it. */
function addressOf(text: string): string {
	const link = readShotLink(text);
	if (link.kind !== "web") throw new Error(`${text} is not a web address`);
	return link.web.url.href;
}

async function recordPicture(address: string): Promise<Recorded> {
	const image = await nodeTransport().loadImage(address);
	if (image.kind === "failed") {
		return { url: address, status: 0, headers: {}, error: image.why };
	}
	if (image.kind !== "bytes") throw new Error(`${address}: ${image.kind}`);
	if (image.bytes.length > largestBytes) {
		throw new Error(`${address} is ${image.bytes.length} bytes: too large`);
	}
	const recorded: Recorded = {
		url: address,
		status: image.status,
		headers:
			image.contentType === undefined
				? {}
				: { "content-type": image.contentType },
		bodyBase64: Buffer.from(image.bytes).toString("base64"),
	};
	if (image.url !== address) {
		const final = new URL(image.url);
		recorded.finalUrl = `${final.origin}${final.pathname}`;
	}
	return recorded;
}

async function recordFolder(slug: string): Promise<void> {
	const [owner = "", repo = ""] = slug.split("__");
	const folder = fileURLToPath(
		new URL(`../fixtures/${slug}/`, import.meta.url),
	);
	const index = await readJson<FixtureIndex>(join(folder, "index.json"));
	const meta = await readJson<FixtureMeta>(join(folder, "meta.json"));
	const readmeFile = index[readmeUrl(owner, repo)];
	if (readmeFile === undefined) throw new Error(`${slug}: no README recorded`);
	const readme = await readJson<Recorded>(join(folder, readmeFile));
	const { images } = summariseReadme(readme.body ?? "");
	const pictures = meta.pictures ?? [];
	for (const { src } of picturesToLoad(images)) {
		const address = addressOf(src);
		if (index[address] !== undefined) continue;
		const file = `12-picture-${String(pictures.length + 1).padStart(2, "0")}.json`;
		const recorded = await recordPicture(address);
		await writeJson(join(folder, file), recorded);
		index[address] = file;
		pictures.push({ file, recordedAt: new Date().toISOString() });
		const outcome = recorded.error
			? `failed: ${recorded.error.reason}`
			: `${recorded.status}`;
		console.log(`${outcome} ${address} -> ${file}`);
	}
	await writeJson(join(folder, "index.json"), index);
	await writeJson(join(folder, "meta.json"), { ...meta, pictures });
}

async function main(): Promise<void> {
	const slugs = process.argv.slice(2);
	if (slugs.length === 0) {
		throw new Error(
			"usage: node scripts/record-readme-pictures.ts <owner__repo>...",
		);
	}
	for (const slug of slugs) await recordFolder(slug);
}

main().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
});
