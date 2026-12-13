import { expect, test } from "@playwright/test";

// The checks are most of the code of the app, so they are a second file, fetched after the form has
// shown (see src/web/engine.ts). Two things to keep true in a real browser: the first file stays
// small, and a second file that cannot be fetched is reported as that, not as a bug.

const engineFile = /\/assets\/engine-modules-[\w-]+\.js$/;
const entryFile = /\/assets\/index-[\w-]+\.js$/;
// The clients of GitLab and Codeberg (src/fetch/host-clients.ts), fetched by a check of a project there.
const hostClientsFile = /\/assets\/host-clients-[\w-]+\.js$/;

test("the form comes first and is small, and the checks follow in a second file with nothing pressed", async ({
	page,
}) => {
	const entry = page.waitForResponse(entryFile);
	const engine = page.waitForRequest(engineFile);
	await page.goto("/");
	await expect(
		page.getByRole("form", { name: "Check a project" }),
	).toBeVisible();
	const entryBytes = (await (await entry).body()).length;
	// The checks alone are over 400 kB: the day a static import puts them back here, this fails.
	expect(entryBytes).toBeLessThan(200_000);
	await engine;
});

test("when the second file cannot be fetched, a check says so, and works once the connection is back", async ({
	page,
}) => {
	await page.route(engineFile, (route) => route.abort());
	// Every other site fails as it does offline, so nothing reaches the real network.
	await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
	await page.goto("/");
	await page.getByLabel("Code URL").fill("https://github.com/o/r");
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("alert")).toContainText(
		"The code that runs the checks could not be loaded, so nothing was checked.",
	);
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toHaveCount(0);

	await page.unroute(engineFile);
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toBeVisible();
	await expect(page.getByRole("alert")).toHaveCount(0);
});

// GitHub's client is in the engine file; the clients of the other hosts are a third file, fetched
// only when a project on one of them is checked (src/fetch/providers.ts).

test("a check of a GitHub project never fetches the file of the other hosts' clients", async ({
	page,
}) => {
	const requested: string[] = [];
	page.on("request", (request) => requested.push(request.url()));
	await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
	await page.goto("/");
	await page.getByLabel("Code URL").fill("https://github.com/o/r");
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toBeVisible();
	expect(requested.filter((url) => hostClientsFile.test(url))).toEqual([]);
});

test("a check of a Codeberg project fetches that file, and only when the check starts", async ({
	page,
}) => {
	await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
	const engine = page.waitForResponse(engineFile);
	await page.goto("/");
	await engine;
	const requested: string[] = [];
	page.on("request", (request) => requested.push(request.url()));
	await page.getByLabel("Code URL").fill("https://codeberg.org/o/r");
	expect(requested.filter((url) => hostClientsFile.test(url))).toEqual([]);
	const hostClients = page.waitForResponse(hostClientsFile);
	await page.getByRole("button", { name: "Check" }).click();
	expect((await hostClients).ok()).toBe(true);
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toBeVisible();
});

test("when the clients of the other hosts cannot be fetched, a check of a GitLab project says so, and works once the connection is back", async ({
	page,
}) => {
	await page.route(hostClientsFile, (route) => route.abort());
	await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
	await page.goto("/");
	await page.getByLabel("Code URL").fill("https://gitlab.com/o/r");
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("alert")).toContainText(
		"The code that runs the checks could not be loaded, so nothing was checked.",
	);
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toHaveCount(0);

	await page.unroute(hostClientsFile);
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toBeVisible();
	await expect(page.getByRole("alert")).toHaveCount(0);
});
