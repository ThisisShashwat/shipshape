import { expect, test } from "@playwright/test";
import { serveRecorded } from "./recorded.ts";

// A link that fills the form (the Check page's hash with the project in it), in a real browser:
// opening it asks no site anything, pressing Check does, and the link the page copies fills the
// form the same way.

const link =
	"/#/check?code=https%3A%2F%2Fgithub.com%2Fpod4g%2Fhiper&play=https%3A%2F%2Fwww.npmjs.com%2Fpackage%2Fhiper";

test("a link fills the form and asks nothing until Check is pressed", async ({
	page,
}) => {
	const log = await serveRecorded(page, ["pod4g__hiper", "registries"]);
	await page.goto(link);
	await expect(page.getByLabel("Code URL")).toHaveValue(
		"https://github.com/pod4g/hiper",
	);
	await expect(page.getByLabel("Playable URL")).toHaveValue(
		"https://www.npmjs.com/package/hiper",
	);
	await expect(page.getByRole("status").first()).toContainText(
		"filled in from a link",
	);
	await page.waitForTimeout(300);
	expect(
		log.requests.filter((r) => new URL(r.url).host !== "localhost:4173"),
	).toEqual([]);

	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toBeVisible();
});

test("the link the page copies opens on the same project", async ({
	page,
	context,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await serveRecorded(page, ["pod4g__hiper", "registries"]);
	await page.goto(link);
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toBeVisible();
	await page.getByRole("button", { name: "Copy link to this check" }).click();
	await expect(page.locator(".notice")).toContainText("The link is copied");
	const copied = await page.evaluate(() => navigator.clipboard.readText());
	expect(copied).toContain(
		"#/check?code=https%3A%2F%2Fgithub.com%2Fpod4g%2Fhiper",
	);

	await page.goto("about:blank");
	await page.goto(copied);
	await expect(page.getByLabel("Code URL")).toHaveValue(
		"https://github.com/pod4g/hiper",
	);
});
