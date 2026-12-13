// Measures which cross-origin answers a page on the web app's own origin may read, in a real
// Chromium: the observations that `src/catalogue/cors.ts` records and docs/architecture.md tables.
//
//   node scripts/probe-cors.ts <url>...
//
// A blank page is served at the app's address (the real site is never asked), and each address is
// fetched from it with `mode: "cors"`, as the web app's transport does. For each one the script
// prints whether the page could read the answer, the status, the content type and the CORS header
// that actually came over the wire (which a blocked page cannot see itself). Run by hand; never part
// of the test suite, and a few requests to public pages at a time.
import { chromium } from "@playwright/test";

const appOrigin = "https://thisisshashwat.github.io";
/** Between two requests: the sites measured limit how fast one address may ask, and a refusal for that carries no CORS header. */
const pauseMs = 4000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Observation = {
	url: string;
	/** What the page's `fetch` did: read the answer, or failed the way a CORS refusal fails. */
	readable: boolean;
	status?: number;
	contentType?: string;
	/** The browser's own reason when the request failed (`net::ERR_FAILED` for a refusal by CORS). */
	failure?: string;
	/** The status that came over the wire, as the browser's network layer saw it: present even when the page was not allowed to read the answer. */
	wireStatus?: number;
	/** The `Access-Control-Allow-Origin` header that came over the wire. */
	allowOrigin?: string;
	/** The characters of body the page read, when it could. */
	characters?: number;
	error?: string;
};

async function observe(urls: string[]): Promise<Observation[]> {
	const browser = await chromium.launch();
	try {
		const page = await browser.newPage();
		await page.route(`${appOrigin}/probe`, (route) =>
			route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
		);
		await page.goto(`${appOrigin}/probe`);
		const wire = new Map<
			string,
			{ status: number; allowOrigin: string | undefined }
		>();
		page.on("response", (response) =>
			wire.set(response.url(), {
				status: response.status(),
				allowOrigin: response.headers()["access-control-allow-origin"],
			}),
		);
		const failures = new Map<string, string>();
		page.on("requestfailed", (request) =>
			failures.set(request.url(), request.failure()?.errorText ?? "failed"),
		);
		const results: Observation[] = [];
		for (const url of urls) {
			if (results.length > 0) await sleep(pauseMs);
			const seen = await page.evaluate(async (address) => {
				try {
					const response = await fetch(address, { mode: "cors" });
					const text = await response.text();
					return {
						readable: true,
						status: response.status,
						contentType: response.headers.get("content-type") ?? undefined,
						characters: text.length,
					};
				} catch (error) {
					return { readable: false, error: String(error) };
				}
			}, url);
			const onWire = wire.get(url);
			const failure = failures.get(url);
			results.push({
				url,
				...seen,
				...(failure === undefined ? {} : { failure }),
				...(onWire === undefined ? {} : { wireStatus: onWire.status }),
				...(onWire?.allowOrigin === undefined
					? {}
					: { allowOrigin: onWire.allowOrigin }),
			});
		}
		return results;
	} finally {
		await browser.close();
	}
}

async function main(): Promise<void> {
	const urls = process.argv.slice(2);
	if (urls.length === 0) {
		throw new Error("usage: node scripts/probe-cors.ts <url>...");
	}
	const day = new Date().toISOString().slice(0, 10);
	console.log(`observed ${day} from ${appOrigin}`);
	for (const result of await observe(urls)) {
		console.log(JSON.stringify(result));
	}
}

main().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
});
