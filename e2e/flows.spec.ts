import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { serveRecorded } from "./recorded.ts";

// Four flows in a real browser, the network answered from recorded responses of real repositories
// (see e2e/recorded.ts): check one project, import a queue, answer questions by the keyboard, and
// confirm that a GitHub token goes to api.github.com and nowhere else.

const hiper = ["pod4g__hiper", "registries"];
const screenshot =
	"https://raw.githubusercontent.com/Durburz/interphase/master/layout.png";

test("check one project: results by area, a page the browser may not read says so, a picture loads", async ({
	page,
}) => {
	const log = await serveRecorded(page, [...hiper, "images"]);
	// The browser loads a picture with an img element and never gets its bytes, so the image reader
	// (a file of its own, fetched only where bytes arrive) is not asked for.
	const imageReader: string[] = [];
	page.on("request", (request) => {
		if (/\/assets\/image-[\w-]+\.js$/.test(request.url())) {
			imageReader.push(request.url());
		}
	});
	await page.goto("/");
	await page.getByLabel("Code URL").fill("https://github.com/pod4g/hiper");
	await page
		.getByLabel("Playable URL")
		.fill("https://www.npmjs.com/package/hiper");
	await page.getByLabel("Screenshot URL").fill(screenshot);
	await page.getByRole("button", { name: "Check" }).click();

	const verdict = page.getByRole("heading", { name: /^Verdict:/ });
	await expect(verdict).toBeVisible();
	await expect(verdict).toBeFocused();
	await expect(page.locator('[data-rule="CODE-PUBLIC"]')).toContainText("Pass");
	// npmjs.com cannot be reached from a page at all, so the rule says it could not be read in this
	// browser, and that this does not mean the site is down.
	const reachable = page.locator('[data-rule="PLAY-REACHABLE"]');
	await expect(reachable).toContainText("Could not be read in this browser");
	await expect(reachable).toContainText("does not mean the site is down");
	// The picture is loaded by an img element, which any site allows.
	await expect(page.locator('[data-rule="SHOT-LOADS"]')).toContainText("Pass");
	expect(imageReader).toEqual([]);
	// The README's pictures are on a host this run cannot reach, and a browser cannot tell a dead
	// host from being offline, so they are not held against the README.
	await expect(page.locator('[data-rule="README-IMAGE"]')).toContainText(
		"Pass",
	);
	await expect(page.locator('[data-rule="PLAY-WORKS"]')).toContainText(
		"Needs your answer",
	);
	await expect(page.getByRole("heading", { level: 3 }).first()).toHaveText(
		"Submission fields",
	);

	const hosts = new Set(
		log.requests.map((request) => new URL(request.url).host),
	);
	expect([...hosts].sort()).toEqual(
		expect.arrayContaining(["api.github.com", "raw.githubusercontent.com"]),
	);
	for (const host of hosts) {
		expect([
			"localhost:4173",
			"api.github.com",
			"raw.githubusercontent.com",
			"registry.npmjs.org",
			"www.npmjs.com",
			// The README's own pictures are loaded from their host (the router fails them, as offline).
			"7xt9n8.com2.z0.glb.clouddn.com",
		]).toContain(host);
	}
	expect(log.unrecorded).toEqual([]);
});

test("import a queue: rows pasted with personal columns, a preview, a verdict for each, and the queue survives a reload", async ({
	page,
}) => {
	const log = await serveRecorded(page, [
		"pod4g__hiper",
		"ramazancetinkaya__snake-game",
	]);
	await page.goto("/#/queue");
	await page
		.getByLabel(/Paste rows/)
		.fill(
			[
				"Name\tEmail\tCode URL",
				"Grace Hopper\tgrace@example.test\thttps://github.com/pod4g/hiper",
				"Ada Lovelace\tada@example.test\thttps://github.com/ramazancetinkaya/snake-game",
			].join("\n"),
		);
	await page.getByRole("button", { name: "Preview the rows" }).click();
	const preview = page.getByRole("region", { name: "Preview" });
	await expect(preview).toContainText("2 rows can be checked.");
	await expect(preview).toContainText("2 other columns were dropped");
	await page.getByRole("button", { name: "Use these rows" }).click();
	await page.getByRole("button", { name: "Check the rows" }).click();
	await expect(page.getByText("All 2 rows are checked.")).toBeVisible();

	const rows = page.locator("tr[data-row]");
	await expect(rows).toHaveCount(2);
	for (const row of await rows.all()) {
		await expect(row).toContainText(
			/Ready|Needs changes|Not eligible|Not decided/,
		);
	}
	expect(await page.content()).not.toContain("Grace Hopper");
	expect(await page.content()).not.toContain("example.test");

	// The table as a CSV file: the rows with their verdicts, and none of the dropped columns.
	const download = page.waitForEvent("download");
	await page.getByRole("button", { name: "Download the table as CSV" }).click();
	const file = await download;
	expect(file.suggestedFilename()).toBe("shipshape-queue.csv");
	const csv = readFileSync(await file.path(), "utf8");
	expect(csv.split("\n")[0]).toBe(
		"row,code_url,verdict,failed,warnings,waiting,unreadable",
	);
	expect(csv).toContain("1,https://github.com/pod4g/hiper,");
	expect(csv).toContain("2,https://github.com/ramazancetinkaya/snake-game,");
	expect(csv).not.toMatch(/Grace|Ada|example\.test/);

	// The drafted comment of each row in one Markdown file.
	const commentsDownload = page.waitForEvent("download");
	await page.getByRole("button", { name: "Download the comments" }).click();
	const commentsFile = await commentsDownload;
	expect(commentsFile.suggestedFilename()).toBe("shipshape-queue-comments.md");
	const comments = readFileSync(await commentsFile.path(), "utf8");
	expect(comments).toContain(
		"2 rows: 2 with a comment, 0 not checked in this visit.",
	);
	expect(comments).toContain("## Row 1: <https://github.com/pod4g/hiper>");
	expect(comments).toContain(
		"## Row 2: <https://github.com/ramazancetinkaya/snake-game>",
	);
	expect(comments.match(/^Thanks for submitting your project!/gm)).toHaveLength(
		2,
	);
	expect(comments).not.toMatch(/Grace|Ada|example\.test/);

	// A reload: the table is still there, with its verdicts, and nothing is read again.
	const before = log.requests.length;
	await page.reload();
	await expect(page.locator("tr[data-row]")).toHaveCount(2);
	await expect(page.locator("tr[data-row]").first()).toContainText(
		/Ready|Needs changes|Not eligible|Not decided/,
	);
	// The comments are written from this visit's checks: after a reload there are none to write.
	await page.getByRole("button", { name: "Download the comments" }).click();
	await expect(
		page.getByText("None of the rows shown was checked in this visit"),
	).toBeVisible();
	expect(
		log.requests
			.slice(before)
			.every((r) => r.url.startsWith("http://localhost")),
	).toBe(true);
	const stored = await page.evaluate(() =>
		localStorage.getItem("shipshape:v1"),
	);
	expect(stored).toContain("pod4g/hiper");
	expect(stored).not.toContain("Grace");
	expect(stored).not.toContain("example.test");

	// Opening a row shows its result in the Check view with nothing asked again.
	const asked = log.requests.length;
	await page.getByRole("button", { name: "Open row 1" }).click();
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toBeVisible();
	await expect(page.getByLabel("Code URL")).toHaveValue(
		"https://github.com/pod4g/hiper",
	);
	expect(log.unrecorded).toEqual([]);
	expect(asked).toBeGreaterThan(0);
});

test("answer the questions by keyboard, and a reload keeps the answers", async ({
	page,
}) => {
	await serveRecorded(page, hiper);
	await page.goto("/");
	await page.getByLabel("Code URL").fill("https://github.com/pod4g/hiper");
	await page
		.getByLabel("Playable URL")
		.fill("https://www.npmjs.com/package/hiper");
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toBeVisible();

	const waiting = page.locator(".waiting");
	const first = await waiting.textContent();
	// ] goes to the first question; y, n and u answer three and move on.
	await page.keyboard.press("]");
	await expect(page.locator('li[aria-current="true"]')).toHaveCount(1);
	await page.keyboard.press("y");
	await page.keyboard.press("n");
	await page.keyboard.press("u");
	await expect(page.locator(".notice").last()).toContainText(
		'answered "Not sure"',
	);
	expect(await waiting.textContent()).not.toBe(first);
	const answered = page.locator("li.result", { hasText: "Answered by you" });
	await expect(answered).toHaveCount(3);
	await expect(answered.nth(0)).toContainText("Pass");

	// Typing in a field is not a shortcut.
	await page.getByLabel("Description").fill("yyy nnn uuu");
	await expect(
		page.locator("li.result", { hasText: "Answered by you" }),
	).toHaveCount(3);

	// A reload keeps the form and the answers, and the next check applies them.
	await page.reload();
	await expect(page.getByLabel("Code URL")).toHaveValue(
		"https://github.com/pod4g/hiper",
	);
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toBeVisible();
	await expect(
		page.locator("li.result", { hasText: "Answered by you" }),
	).toHaveCount(3);
});

test("choose a program: its rules are checked too, shown under its name, judged again at once when the choice changes, and kept", async ({
	page,
}) => {
	const log = await serveRecorded(page, ["ramazancetinkaya__snake-game"]);
	await page.goto("/");
	// The programs' rules are a file of their own, and the choice lists them once it has loaded.
	await page.getByLabel("Program rules (optional)").selectOption("spud");
	await page
		.getByLabel("Code URL")
		.fill("https://github.com/ramazancetinkaya/snake-game");
	await page.getByRole("button", { name: "Check" }).click();
	await expect(
		page.getByRole("heading", { name: "Verdict: Needs changes" }),
	).toBeVisible();

	const section = page.getByRole("region", {
		name: "Rules of You Spud, We Spud",
	});
	await expect(section).toBeVisible();
	// The recorded game is plain HTML, CSS and JavaScript, and its code is over the 10 kB the program allows.
	const size = section.locator('[data-rule="PROG-SPUD-4"]');
	await expect(size).toContainText("Fail");
	await expect(size).toContainText("Required");
	await expect(size).toContainText("The program's page says:");
	await expect(size).toContainText("How to fix it:");
	await expect(section.locator('[data-rule="PROG-SPUD-1"]')).toContainText(
		"Pass",
	);
	// The universal results are in their own groups.
	await expect(page.locator('[data-rule="README-PRESENT"]')).toBeVisible();
	await expect(section.locator('[data-rule="README-PRESENT"]')).toHaveCount(0);

	// Another choice judges the check on view again from what it already read: no request is made.
	const before = log.requests.length;
	await page.getByLabel("Program rules (optional)").selectOption("");
	await expect(section).toHaveCount(0);
	await page.getByLabel("Program rules (optional)").selectOption("polygon");
	await expect(
		page.getByRole("region", { name: "Rules of Polygon" }),
	).toBeVisible();
	expect(log.requests.length).toBe(before);

	// The choice is kept.
	await page.reload();
	await expect(page.getByLabel("Program rules (optional)")).toHaveValue(
		"polygon",
	);
	expect(log.unrecorded).toEqual([]);
});

test("a program chosen after the check that rules on the pages has them read, asking GitHub's API for nothing", async ({
	page,
}) => {
	const log = await serveRecorded(page, ["ramazancetinkaya__snake-game"]);
	await page.goto("/");
	await page
		.getByLabel("Code URL")
		.fill("https://github.com/ramazancetinkaya/snake-game");
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toBeVisible();
	const before = log.requests.length;

	await page.getByLabel("Program rules (optional)").selectOption("flavorless");
	const rule = page.locator('[data-rule="PROG-FLAVORLESS-3"]');
	await expect(rule).toContainText("Fail");
	await expect(rule).toContainText("index.html holds CSS");
	await expect(page.getByText(/Check the project again/)).toHaveCount(0);

	const added = log.requests.slice(before).map((request) => request.url);
	expect(added.some((url) => url.endsWith("/index.html"))).toBe(true);
	expect(added.filter((url) => url.includes("api.github.com"))).toEqual([]);
	expect(log.unrecorded).toEqual([]);
});

test("a program chosen on the Queue after the run has the pages of its rows read, asking GitHub's API for nothing", async ({
	page,
}) => {
	const log = await serveRecorded(page, ["ramazancetinkaya__snake-game"]);
	await page.goto("/#/queue");
	await page
		.getByLabel(/Paste rows/)
		.fill("Code URL\nhttps://github.com/ramazancetinkaya/snake-game");
	await page.getByRole("button", { name: "Preview the rows" }).click();
	await page.getByRole("button", { name: "Use these rows" }).click();
	await page.getByRole("button", { name: "Check the rows" }).click();
	await expect(page.getByText("All 1 rows are checked.")).toBeVisible();
	const before = log.requests.length;

	await page.getByLabel("Program rules (optional)").selectOption("flavorless");
	await expect
		.poll(() =>
			log.requests.slice(before).some(({ url }) => url.endsWith("/index.html")),
		)
		.toBe(true);
	await expect(page.getByText("All 1 rows are checked.")).toBeVisible();

	// The row, opened, holds the rule judged on the page, and nothing was left to read again.
	const reads = log.requests.length;
	await page.getByRole("button", { name: "Open row 1" }).click();
	const rule = page.locator('[data-rule="PROG-FLAVORLESS-3"]');
	await expect(rule).toContainText("Fail");
	await expect(rule).toContainText("index.html holds CSS");
	await expect(page.getByText(/Check the project again/)).toHaveCount(0);
	expect(log.requests.length).toBe(reads);

	const added = log.requests.slice(before).map((request) => request.url);
	expect(added.filter((url) => url.includes("api.github.com"))).toEqual([]);
	expect(log.unrecorded).toEqual([]);
});

test("a GitHub token is sent to api.github.com and to no other host", async ({
	page,
}) => {
	const token = "ghp_e2e_token_that_must_not_leak";
	const log = await serveRecorded(page, hiper);
	await page.goto("/#/settings");
	await page.getByLabel("Token", { exact: true }).fill(token);
	await page.getByRole("link", { name: "Check" }).click();
	await page.getByLabel("Code URL").fill("https://github.com/pod4g/hiper");
	await page
		.getByLabel("Playable URL")
		.fill("https://www.npmjs.com/package/hiper");
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toBeVisible();

	const withToken = log.requests.filter((request) =>
		request.authorization?.includes(token),
	);
	expect(withToken.length).toBeGreaterThan(0);
	for (const request of withToken) {
		expect(new URL(request.url).host).toBe("api.github.com");
	}
	const others = log.requests.filter(
		(request) => new URL(request.url).host !== "api.github.com",
	);
	expect(others.length).toBeGreaterThan(0);
	for (const request of others) expect(request.authorization).toBeUndefined();

	// The token is in memory only: not in the stored data, not in a downloaded report.
	expect(
		(await page.evaluate(() => localStorage.getItem("shipshape:v1"))) ?? "",
	).not.toContain(token);
	expect(await page.content()).not.toContain(token);
	expect(log.unrecorded).toEqual([]);
});
