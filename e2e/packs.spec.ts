import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { serveRecorded } from "./recorded.ts";

// A program pack a person makes in the Packs page: the whole way from the form to a verdict in a
// real browser, with the recorded answers of a real repository (a plain HTML, CSS and JavaScript
// game, which has no package.json).

const snake = ["ramazancetinkaya__snake-game"];

async function makeRule(page: Page) {
	await page.getByRole("button", { name: "Make a pack" }).click();
	await page.getByLabel("Name", { exact: true }).fill("Plain files");
	await expect(page.getByLabel("Id", { exact: true })).toHaveValue(
		"plainfiles",
	);
	await page
		.getByLabel("The program's public page")
		.fill("https://example.org/plain");
	await page.getByLabel("Title", { exact: true }).fill("A package.json");
	// The label of a select holds its options' text, so it is matched by its start.
	await page.getByLabel(/^Level/).selectOption("required");
	await page.getByLabel("File names or patterns").fill("package.json");
	await page
		.getByLabel(/How to fix it/)
		.fill("Add a package.json file that lists what the project needs.");
	await page
		.getByLabel(/The sentence of the program's page/)
		.fill("Every project has a package.json.");
	await page.getByRole("button", { name: "Save the pack" }).click();
	await expect(
		page.getByText(/Saved the pack Plain files \(1 rule\)/),
	).toBeVisible();
}

async function checkWithThePack(page: Page) {
	await page.getByRole("link", { name: "Check", exact: true }).click();
	await page
		.getByLabel("Program rules (optional)")
		.selectOption({ label: "Plain files" });
	await page
		.getByLabel("Code URL")
		.fill("https://github.com/ramazancetinkaya/snake-game");
	await page.getByRole("button", { name: "Check" }).click();
	const section = page.getByRole("region", { name: "Rules of Plain files" });
	await expect(section).toBeVisible();
	const rule = section.locator('[data-rule="PROG-PLAINFILES-1"]');
	await expect(rule).toContainText("Fail");
	await expect(rule).toContainText("Required");
	await expect(rule).toContainText("The program's page says:");
	await expect(
		page.getByRole("heading", { name: "Verdict: Needs changes" }),
	).toBeVisible();
}

test("make a rule, check a recorded project, see it fail, export the pack, and import it somewhere else", async ({
	page,
	browser,
}, testInfo) => {
	const log = await serveRecorded(page, snake);
	await page.goto("/#/packs");
	await expect(page.getByText("You have not made a pack yet.")).toBeVisible();
	await makeRule(page);
	await expect(
		page.getByRole("heading", { level: 4, name: /Plain files/ }),
	).toBeVisible();
	await checkWithThePack(page);

	// The pack is kept: a reload still lists it, chosen, with no visit to the Packs page.
	await page.reload();
	await expect(page.getByLabel("Program rules (optional)")).toHaveValue(
		"plainfiles",
	);
	await expect(
		page.getByLabel("Program rules (optional)").locator("optgroup option"),
	).toHaveText(["Plain files"]);

	// Export: a file the command line reads.
	await page.getByRole("link", { name: "Packs" }).click();
	const download = page.waitForEvent("download");
	await page.getByRole("button", { name: "Export Plain files" }).click();
	const file = await download;
	expect(file.suggestedFilename()).toBe("shipshape-pack-plainfiles.json");
	const path = await file.path();
	const exported = JSON.parse(readFileSync(path, "utf8"));
	expect(exported).toMatchObject({ id: "plainfiles", name: "Plain files" });
	expect(exported.rules[0]).toMatchObject({
		id: "PROG-PLAINFILES-1",
		level: "required",
		predicate: { kind: "filesPresent", globs: ["package.json"] },
	});

	// Another browser: nothing there; the file brings the pack, and the same check fails the same way.
	const other = await browser.newContext({
		baseURL: testInfo.project.use.baseURL,
	});
	const second = await other.newPage();
	await serveRecorded(second, snake);
	await second.goto("/#/packs");
	await expect(second.getByText("You have not made a pack yet.")).toBeVisible();
	await second.getByLabel("Import a pack file").setInputFiles(path);
	await expect(
		second.getByText(/Imported the pack Plain files \(1 rule\)/),
	).toBeVisible();
	await checkWithThePack(second);
	await other.close();

	expect(log.unrecorded).toEqual([]);
});

test("a pack that is not right is not saved, and every reason is said", async ({
	page,
}) => {
	await page.goto("/#/packs");
	await page.getByRole("button", { name: "Make a pack" }).click();
	await page.getByLabel("Name", { exact: true }).fill("Plain files");
	await page.getByRole("button", { name: "Save the pack" }).click();
	const alert = page.getByRole("alert");
	await expect(alert).toContainText("The pack was not saved:");
	await expect(alert).toContainText("the pack's page must be an https address");
	await expect(alert).toContainText("rule 1 title must be");
	await expect(alert).toContainText("rule 1 fix must be 20 to 400 characters");
	// Nothing was kept, and the form is still there to fix.
	await expect(page.getByLabel("Name", { exact: true })).toHaveValue(
		"Plain files",
	);
	await page.getByRole("button", { name: "Cancel" }).click();
	await expect(page.getByText("You have not made a pack yet.")).toBeVisible();
});

test("a file that is not a pack is not imported", async ({ page }) => {
	await page.goto("/#/packs");
	await page.getByLabel("Import a pack file").setInputFiles({
		name: "pack.json",
		mimeType: "application/json",
		buffer: Buffer.from('{ "id": "macondo" }'),
	});
	const alert = page.getByRole("alert");
	await expect(alert).toContainText("The file was not imported:");
	await expect(alert).toContainText("the pack's name must be");
	await expect(page.getByText("You have not made a pack yet.")).toBeVisible();
});
