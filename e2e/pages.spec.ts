import { expect, type Page, test } from "@playwright/test";

// The Queue, Rules and Settings pages are files of their own (src/web/page-modules.ts), fetched when
// their route is first opened, so a visitor who only checks a project never downloads them. In a
// real browser: which files each route fetches, that moving between pages by keyboard still lands
// on the new page's heading, and that a page whose file cannot be fetched says so and loads once the
// connection is back.

// Rollup's hash is 8 characters, so `queue-store-<hash>` is not read as the file `queue`.
const pageFile =
	/\/assets\/(queue-store|queue|rules|settings|pack-store|packs|validate)-[\w-]{8}\.js$/;
const engineFile = /\/assets\/engine-modules-[\w-]+\.js$/;

/** The files of the pages that the browser asked for, by name, in the order they were asked for. */
function watchPages(page: Page): string[] {
	const fetched: string[] = [];
	page.on("request", (request) => {
		const name = pageFile.exec(request.url())?.[1];
		if (name !== undefined) fetched.push(name);
	});
	return fetched;
}

const heading = (page: Page, name: string) =>
	page.getByRole("heading", { level: 2, name });

test("opening the Check page fetches none of the other pages' files", async ({
	page,
}) => {
	const fetched = watchPages(page);
	const engine = page.waitForResponse(engineFile);
	await page.goto("/");
	await expect(
		page.getByRole("form", { name: "Check a project" }),
	).toBeVisible();
	await engine;
	await page.waitForLoadState("networkidle");
	expect(fetched).toEqual([]);
});

test("each page fetches its own file when first opened, and not again", async ({
	page,
}) => {
	const fetched = watchPages(page);
	await page.goto("/");
	const nav = page.getByRole("navigation", { name: "Pages" });

	await nav.getByRole("link", { name: "Queue" }).click();
	await expect(heading(page, "Queue")).toBeVisible();
	expect([...fetched].sort()).toEqual(["queue", "queue-store"]);

	await nav.getByRole("link", { name: "Rules" }).click();
	await expect(heading(page, "Rules")).toBeVisible();
	expect(fetched).toHaveLength(3);
	expect(fetched).toContain("rules");

	// The Packs page, the code that keeps the packs and the validator they share.
	await nav.getByRole("link", { name: "Packs" }).click();
	await expect(heading(page, "Packs")).toBeVisible();
	expect(fetched).toHaveLength(6);
	expect(fetched.slice(3).sort()).toEqual(["pack-store", "packs", "validate"]);

	await nav.getByRole("link", { name: "Settings" }).click();
	await expect(heading(page, "Settings")).toBeVisible();
	expect(fetched).toHaveLength(7);
	expect(fetched).toContain("settings");

	// Back to pages seen: nothing is fetched again.
	await nav.getByRole("link", { name: "Queue" }).click();
	await expect(heading(page, "Queue")).toBeVisible();
	await nav.getByRole("link", { name: "Rules" }).click();
	await expect(heading(page, "Rules")).toBeVisible();
	await nav.getByRole("link", { name: "Packs" }).click();
	await expect(heading(page, "Packs")).toBeVisible();
	expect(fetched).toHaveLength(7);
});

test("a visitor with a pack kept fetches the pack code at the start, and one with none fetches none", async ({
	page,
}) => {
	const fetched = watchPages(page);
	await page.goto("/");
	await page.waitForLoadState("networkidle");
	expect(fetched).toEqual([]);

	await page.evaluate(() => {
		const pack = {
			id: "mine",
			name: "Mine",
			page: "https://example.org/mine",
			readOn: "2026-12-13",
			rules: [
				{
					id: "PROG-MINE-1",
					title: "A readme",
					level: "recommended",
					appliesTo: "all",
					predicate: { kind: "filesPresent", globs: ["readme.md"] },
					fix: "Add a readme.md file that says what the project is.",
					says: "Every project has a readme.",
				},
			],
		};
		localStorage.setItem("shipshape:v1", JSON.stringify({ packs: [pack] }));
	});
	await page.reload();
	await expect(
		page.getByLabel("Program rules (optional)").locator("optgroup option"),
	).toHaveText(["Mine"]);
	// The code that keeps the packs and checks them, and not the Packs page.
	expect([...fetched].sort()).toEqual(["pack-store", "validate"]);
});

test("a page opened by its address fetches only its own file", async ({
	page,
}) => {
	const fetched = watchPages(page);
	await page.goto("/#/rules");
	await expect(heading(page, "Rules")).toBeVisible();
	expect(fetched).toEqual(["rules"]);
});

test("moving to a page by keyboard leaves the focus on its heading", async ({
	page,
}) => {
	await page.goto("/");
	for (const name of ["Rules", "Settings", "Queue"]) {
		const link = page
			.getByRole("navigation", { name: "Pages" })
			.getByRole("link", { name });
		await link.focus();
		await page.keyboard.press("Enter");
		await expect(heading(page, name)).toBeFocused();
	}
});

test("a page whose file cannot be fetched says so, and loads once the connection is back", async ({
	page,
}) => {
	await page.route(/\/assets\/rules-[\w-]+\.js$/, (route) => route.abort());
	await page.goto("/");
	await page
		.getByRole("navigation", { name: "Pages" })
		.getByRole("link", { name: "Rules" })
		.click();
	await expect(page.getByRole("alert")).toContainText(
		"The code of the Rules page could not be loaded. Check your connection, then try again or reload the page.",
	);
	await expect(heading(page, "Rules")).toHaveCount(0);

	await page.unroute(/\/assets\/rules-[\w-]+\.js$/);
	await page.getByRole("button", { name: "Try again" }).click();
	await expect(heading(page, "Rules")).toBeVisible();
	await expect(page.getByRole("alert")).toHaveCount(0);
});

test("the queue's own code failing to arrive is told the same way, and the page works once it does", async ({
	page,
}) => {
	const storeFile = /\/assets\/queue-store-[\w-]+\.js$/;
	await page.route(storeFile, (route) => route.abort());
	await page.goto("/#/queue");
	await expect(page.getByRole("alert")).toContainText(
		"The code of the Queue page could not be loaded.",
	);

	await page.unroute(storeFile);
	await page.getByRole("button", { name: "Try again" }).click();
	await expect(heading(page, "Queue")).toBeVisible();
	await expect(page.getByLabel(/Paste rows/)).toBeVisible();
});
