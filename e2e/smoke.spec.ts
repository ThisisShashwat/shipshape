import { expect, test } from "@playwright/test";

test("the page loads and names the product", async ({ page }) => {
	await page.goto("/");
	await expect(
		page.getByRole("heading", { level: 1, name: "shipshape" }),
	).toBeVisible();
	await expect(
		page.getByRole("form", { name: "Check a project" }),
	).toBeVisible();
});

test("an empty form asks for the Code URL and checks nothing", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("alert")).toContainText("Enter the Code URL");
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toHaveCount(0);
});

test("when no site can be reached, every result says so and the verdict is not ready", async ({
	page,
}) => {
	// A real browser, with every request failing as it does offline or behind a blocker.
	await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
	await page.goto("/");
	await page.getByLabel("Code URL").fill("https://github.com/o/r");
	await page.getByRole("button", { name: "Check" }).click();
	const verdict = page.getByRole("heading", { name: /^Verdict:/ });
	await expect(verdict).toBeVisible();
	await expect(verdict).not.toContainText("Ready");
	await expect(page.locator('[data-rule="CODE-PUBLIC"]')).toContainText(
		"Could not be read",
	);
});
