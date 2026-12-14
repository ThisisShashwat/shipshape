import { expect, test } from "@playwright/test";
import { serveRecorded } from "./recorded.ts";

// A phone is about 360 CSS pixels wide. No page may need sideways scrolling: a table or a command
// scrolls inside its own box, and everything else wraps.
test.use({ viewport: { width: 360, height: 740 } });

// Text is wider in some fonts than in others (a Linux machine's default is wider than Windows's
// Segoe UI, which let an overflow pass here and fail in CI). Use a wide font everywhere: Verdana
// where it exists, DejaVu Sans (its close relative) on Linux.
test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => {
		addEventListener("DOMContentLoaded", () => {
			const style = document.createElement("style");
			style.textContent =
				'html, body, button, input, select, textarea { font-family: Verdana, "DejaVu Sans", sans-serif !important; }';
			document.head.append(style);
		});
	});
});

async function fitsTheScreen(page: import("@playwright/test").Page) {
	const widths = await page.evaluate(() => ({
		page: document.documentElement.scrollWidth,
		screen: window.innerWidth,
		// What sticks out past the right edge, to name in the failure.
		beyond: [...document.querySelectorAll("body *")]
			.filter((element) => element.getBoundingClientRect().right > innerWidth)
			.slice(0, 8)
			.map(
				(element) =>
					`${element.tagName.toLowerCase()}.${element.className} to ${Math.round(element.getBoundingClientRect().right)}`,
			),
	}));
	expect(widths.page, widths.beyond.join("; ")).toBeLessThanOrEqual(
		widths.screen,
	);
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

	// Checked again, the page says what changed since the check before.
	await page.getByRole("button", { name: "Check", exact: true }).click();
	await expect(
		page.getByRole("heading", { name: /^Since the check of / }),
	).toBeVisible();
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

	// The Packs page: the list, a pack started from a program's with its rules and a condition on show.
	await page.getByRole("link", { name: "Packs" }).click();
	await expect(
		page.getByRole("heading", { level: 2, name: "Packs" }),
	).toBeVisible();
	await fitsTheScreen(page);
	await page.getByLabel("Start from").selectOption("macondo");
	await page.getByRole("button", { name: "Make a pack" }).click();
	await expect(page.getByRole("group", { name: "Rule 4" })).toBeVisible();
	await page.getByLabel("Who it is for").first().selectOption("types");
	await fitsTheScreen(page);
	// A rule for chosen kinds needs at least one chosen.
	await page
		.getByRole("group", { name: "Rule 1" })
		.getByLabel("hardware", { exact: true })
		.check();
	await page.getByRole("button", { name: "Save the pack" }).click();
	await expect(
		page.getByText(/Saved the pack Macondo, my version/),
	).toBeVisible();
	await fitsTheScreen(page);

	await page.getByRole("link", { name: "Settings" }).click();
	await expect(
		page.getByRole("heading", { level: 2, name: "Settings" }),
	).toBeVisible();
	await fitsTheScreen(page);
});
