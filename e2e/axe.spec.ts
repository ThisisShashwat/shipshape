import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { serveRecorded } from "./recorded.ts";

// axe-core on every page of the app, in a real browser, in the light and the dark colour scheme: it
// sees what the component tests' audit cannot (the contrast of the colours the page really draws,
// the order of focus, names the browser works out). A serious or critical violation fails the test;
// anything less is shown in the list of the run, with the page it was found on.
//
// The pages are drawn with reduced motion from the start: every button fades its opacity over 0.15 s
// when it is enabled or disabled (style.css, only without that preference), and an audit that starts
// inside that window measures the button half faded (a contrast of 3.06, under the 4.5 asked for, in
// the light colours) and fails on a fast run. The colours that count are the final ones. It has to be set before the page is used:
// a transition that has begun keeps running when the preference changes later.
test.use({ reducedMotion: "reduce" });

const hiper = ["pod4g__hiper", "registries"];
const snake = ["ramazancetinkaya__snake-game"];

type Violation = Awaited<
	ReturnType<AxeBuilder["analyze"]>
>["violations"][number];

const blocking = (violation: Violation) =>
	violation.impact === "serious" || violation.impact === "critical";

const describe = (violation: Violation) =>
	`${violation.id} (${violation.impact}): ${violation.help}, on ${violation.nodes
		.slice(0, 3)
		.map((node) => node.target.join(" "))
		.join(
			"; ",
		)}${violation.nodes.length > 3 ? ` and ${violation.nodes.length - 3} more` : ""}`;

/** Run axe on the page as it is. Everything it finds is shown; a serious or critical finding fails the test. */
async function audit(page: Page, where: string, scheme: "light" | "dark") {
	await page.emulateMedia({ colorScheme: scheme });
	const { violations } = await new AxeBuilder({ page }).analyze();
	// On show in the run: what was found, even when it does not fail the test.
	console.log(
		`axe, ${where}, ${scheme} colours: ${violations.length === 0 ? "no violations" : violations.map(describe).join(" | ")}`,
	);
	for (const violation of violations) {
		test.info().annotations.push({
			type: `axe ${where} (${scheme})`,
			description: describe(violation),
		});
	}
	expect(
		violations.filter(blocking).map(describe),
		`${where}, ${scheme} colours`,
	).toEqual([]);
}

/** Both colour schemes: the page is drawn again for each. */
async function auditBoth(page: Page, where: string) {
	await audit(page, where, "light");
	await audit(page, where, "dark");
}

test("the Check page, empty", async ({ page }) => {
	await serveRecorded(page, hiper);
	await page.goto("/");
	await expect(
		page.getByRole("form", { name: "Check a project" }),
	).toBeVisible();
	await auditBoth(page, "the Check page, empty");
});

test("the Check page with results and questions, and with the shortcuts open", async ({
	page,
}) => {
	// Four states of the page, each audited in light and in dark colours: 25 of the default 30
	// seconds alone on a development PC, and over them when the machine is busy.
	test.setTimeout(90_000);
	await serveRecorded(page, hiper);
	await page.goto("/");
	await page.getByLabel("Code URL").fill("https://github.com/pod4g/hiper");
	await page
		.getByLabel("Playable URL")
		.fill("https://www.npmjs.com/package/hiper");
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toBeVisible();
	await auditBoth(page, "the Check page with results");
	// Checked again, the page says what changed since the check before.
	await page.getByRole("button", { name: "Check", exact: true }).click();
	await expect(
		page.getByRole("heading", { name: /^Since the check of / }),
	).toBeVisible();
	await auditBoth(
		page,
		"the Check page with what changed since the last check",
	);
	await page.keyboard.press("?");
	await expect(
		page.getByRole("region", { name: "Keyboard shortcuts" }),
	).toBeVisible();
	await auditBoth(page, "the Check page with the shortcuts open");
});

test("the Check page with a program's rules", async ({ page }) => {
	await serveRecorded(page, snake);
	await page.goto("/");
	await page.getByLabel("Program rules (optional)").selectOption("spud");
	await page
		.getByLabel("Code URL")
		.fill("https://github.com/ramazancetinkaya/snake-game");
	await page.getByRole("button", { name: "Check" }).click();
	await expect(
		page.getByRole("region", { name: "Rules of You Spud, We Spud" }),
	).toBeVisible();
	await auditBoth(page, "the Check page with a program's rules");
});

test("the Queue page: empty, with a preview, and with the table", async ({
	page,
}) => {
	await serveRecorded(page, [...hiper, ...snake]);
	await page.goto("/#/queue");
	await expect(
		page.getByRole("heading", { level: 2, name: "Queue" }),
	).toBeVisible();
	await auditBoth(page, "the Queue page, empty");
	await page
		.getByLabel(/Paste rows/)
		.fill(
			"Code URL\nhttps://github.com/pod4g/hiper\nhttps://github.com/ramazancetinkaya/snake-game",
		);
	await page.getByRole("button", { name: "Preview the rows" }).click();
	await expect(page.getByRole("region", { name: "Preview" })).toBeVisible();
	await auditBoth(page, "the Queue page with a preview");
	await page.getByRole("button", { name: "Use these rows" }).click();
	await page.getByRole("button", { name: "Check the rows" }).click();
	await expect(page.getByText("All 2 rows are checked.")).toBeVisible();
	await auditBoth(page, "the Queue page with the table");
});

test("the Rules page, with the rules of the programs", async ({ page }) => {
	await serveRecorded(page, hiper);
	await page.goto("/#/rules");
	await expect(
		page.getByRole("heading", { name: "Rules of programs" }),
	).toBeVisible();
	await auditBoth(page, "the Rules page");
});

test("the Packs page: empty, with the form of a pack and its errors, and with a pack listed", async ({
	page,
}) => {
	await serveRecorded(page, hiper);
	await page.goto("/#/packs");
	await expect(
		page.getByRole("heading", { level: 2, name: "Packs" }),
	).toBeVisible();
	await auditBoth(page, "the Packs page, empty");

	await page.getByRole("button", { name: "Make a pack" }).click();
	await page.getByLabel("Name", { exact: true }).fill("Plain files");
	await page.getByRole("button", { name: "Add a rule" }).click();
	await page.getByLabel("Who it is for").first().selectOption("types");
	await page
		.getByLabel("Only for projects that meet another test")
		.first()
		.check();
	await auditBoth(page, "the Packs page with the form");
	await page.getByRole("button", { name: "Save the pack" }).click();
	await expect(page.getByRole("alert")).toContainText("was not saved");
	await auditBoth(page, "the Packs page with the errors of a form");

	await page.getByRole("button", { name: "Cancel" }).click();
	await page.getByRole("button", { name: "Make a pack" }).click();
	await page.getByLabel("Name", { exact: true }).fill("Plain files");
	await page
		.getByLabel("The program's public page")
		.fill("https://example.org/p");
	await page.getByLabel("Title", { exact: true }).fill("A package.json");
	await page.getByLabel("File names or patterns").fill("package.json");
	await page
		.getByLabel(/How to fix it/)
		.fill("Add a package.json file that lists what the project needs.");
	await page
		.getByLabel(/The sentence of the program's page/)
		.fill("Every project has a package.json.");
	await page.getByRole("button", { name: "Save the pack" }).click();
	await expect(page.getByText(/Saved the pack Plain files/)).toBeVisible();
	await auditBoth(page, "the Packs page with a pack listed");
});

test("the Settings page, with the confirmation open", async ({ page }) => {
	await serveRecorded(page, hiper);
	await page.goto("/#/settings");
	await expect(
		page.getByRole("heading", { level: 2, name: "Settings" }),
	).toBeVisible();
	await auditBoth(page, "the Settings page");
	await page.getByRole("button", { name: "Clear everything" }).click();
	await auditBoth(page, "the Settings page with the confirmation");
});
