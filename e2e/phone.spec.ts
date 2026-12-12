import { expect, test } from "@playwright/test";
import { serveRecorded } from "./recorded.ts";

// A phone is about 360 CSS pixels wide. No page may need sideways scrolling: a table or a command
// scrolls inside its own box, and everything else wraps.
test.use({ viewport: { width: 360, height: 740 } });

async function fitsTheScreen(page: import("@playwright/test").Page) {
	const widths = await page.evaluate(() => ({
		page: document.documentElement.scrollWidth,
		screen: window.innerWidth,
	}));
	expect(widths.page).toBeLessThanOrEqual(widths.screen);
}

test("every page fits a 360 pixel wide screen, with results and a queue on show", async ({
	page,
}) => {
	await serveRecorded(page, [
		"pod4g__hiper",
		"ramazancetinkaya__snake-game",
		"registries",
	]);
	await page.goto("/");
	await fitsTheScreen(page);

	await page.getByLabel("Code URL").fill("https://github.com/pod4g/hiper");
	await page
		.getByLabel("Playable URL")
		.fill("https://www.npmjs.com/package/hiper");
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toBeVisible();
	await fitsTheScreen(page);

	await page.getByRole("link", { name: "Queue" }).click();
	await page
		.getByLabel(/Paste rows/)
		.fill(
			"Code URL\nhttps://github.com/pod4g/hiper\nhttps://github.com/ramazancetinkaya/snake-game",
		);
	await page.getByRole("button", { name: "Preview the rows" }).click();
	await fitsTheScreen(page);
	await page.getByRole("button", { name: "Use these rows" }).click();
	await page.getByRole("button", { name: "Check the rows" }).click();
	await expect(page.getByText("All 2 rows are checked.")).toBeVisible();
	await fitsTheScreen(page);

	await page.getByRole("link", { name: "Rules" }).click();
	await expect(
		page.getByRole("heading", { level: 2, name: "Rules" }),
	).toBeVisible();
	await fitsTheScreen(page);

	await page.getByRole("link", { name: "Settings" }).click();
	await expect(
		page.getByRole("heading", { level: 2, name: "Settings" }),
	).toBeVisible();
	await fitsTheScreen(page);
});
