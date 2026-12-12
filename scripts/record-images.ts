// Records how public image links answer, as the fixture folder `fixtures/images/`: the screenshot
// tests replay these answers (real bytes included) instead of asking the sites.
//
//   node scripts/record-images.ts <url>...
//
// Each address is loaded once with the Node transport (redirects followed) and added to
// `index.json` and `meta.json`. The bytes are kept whole, as base64; an image larger than 150 kB is
// refused, to keep the repository small. An address that is already recorded is refused. Only the
// content type is kept as a header. Not part of the test suite.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { FixtureIndex, Recorded } from "../src/fetch/fixture.ts";
import { nodeTransport } from "../src/fetch/node.ts";

const largestBytes = 150_000;

type ImagesMeta = {
	images: { file: string; url: string; recordedAt: string; bytes: number }[];
};

async function readJson<T>(file: string, fallback: T): Promise<T> {
	try {
		return JSON.parse(await readFile(file, "utf8")) as T;
	} catch {
		return fallback;
	}
}

/** `raw.githubusercontent.com/durburz/interphase/master/layout.png` becomes `durburz-interphase-master-layout-png`. */
function slugOf(url: string): string {
	const { pathname } = new URL(url);
	return pathname
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")
		.slice(0, 60);
}

async function main(): Promise<void> {
	const urls = process.argv.slice(2);
	if (urls.length === 0) {
		throw new Error("usage: node scripts/record-images.ts <url>...");
	}
	const folder = fileURLToPath(new URL("../fixtures/images/", import.meta.url));
	await mkdir(folder, { recursive: true });
	const index = await readJson<FixtureIndex>(join(folder, "index.json"), {});
	const meta = await readJson<ImagesMeta>(join(folder, "meta.json"), {
		images: [],
	});
	const transport = nodeTransport();
	for (const url of urls) {
		if (index[url] !== undefined) throw new Error(`${url} is already recorded`);
		const image = await transport.loadImage(url);
		if (image.kind !== "bytes") {
			throw new Error(`${url}: ${JSON.stringify(image)}`);
		}
		if (image.bytes.length > largestBytes) {
			throw new Error(
				`${url} is ${image.bytes.length} bytes: too large to keep`,
			);
		}
		const file = `${String(Object.keys(index).length + 1).padStart(2, "0")}-${slugOf(url)}.json`;
		const recorded: Recorded = {
			url,
			status: image.status,
			headers:
				image.contentType === undefined
					? {}
					: { "content-type": image.contentType },
			bodyBase64: Buffer.from(image.bytes).toString("base64"),
		};
		if (image.url !== url) recorded.finalUrl = image.url;
		await writeFile(
			join(folder, file),
			`${JSON.stringify(recorded, null, 2)}\n`,
		);
		index[url] = file;
		meta.images.push({
			file,
			url,
			recordedAt: new Date().toISOString(),
			bytes: image.bytes.length,
		});
		console.log(
			`${image.status} ${url} -> ${file} (${image.bytes.length} bytes)`,
		);
	}
	await writeFile(
		join(folder, "index.json"),
		`${JSON.stringify(index, null, 2)}\n`,
	);
	await writeFile(
		join(folder, "meta.json"),
		`${JSON.stringify(meta, null, 2)}\n`,
	);
}

main().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
});
