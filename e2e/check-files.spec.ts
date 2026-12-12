import { expect, test } from "@playwright/test";
import { serveRecorded } from "./recorded.ts";

// The checks written for particular kinds of project are files of their own (src/checks/types),
// fetched only for a project that needs them. In a real browser: a hardware project fetches the
// hardware checks and no other group, a web app fetches none, and a group that cannot be fetched
// is reported as that and works once the connection is back.

const groupFile = /\/assets\/group-([a-z]+)-[\w-]+\.js$/;

/** The groups of checks a page fetched, by name, in the order they were asked for. */
function watchGroups(page: import("@playwright/test").Page): string[] {
	const fetched: string[] = [];
	page.on("request", (request) => {
		const group = groupFile.exec(request.url())?.[1];
		if (group !== undefined) fetched.push(group);
	});
	return fetched;
}

test("a hardware project fetches the hardware checks and no other file of checks", async ({
	page,
}) => {
	const fetched = watchGroups(page);
	await serveRecorded(page, ["Durburz__interphase"]);
	await page.goto("/");
	await page
		.getByLabel("Code URL")
		.fill("https://github.com/Durburz/interphase");
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toBeVisible();
	await expect(page.locator('[data-rule="HW-BOM"]')).not.toContainText(
		"does not apply",
	);
	expect(fetched).toEqual(["hardware"]);
});

test("a web app fetches no file of checks: the form, the engine and the program rules are all it needs", async ({
	page,
}) => {
	const fetched = watchGroups(page);
	await serveRecorded(page, ["Yogesh-9680__Todo-app"]);
	await page.goto("/");
	await page
		.getByLabel("Code URL")
		.fill("https://github.com/Yogesh-9680/Todo-app");
	await page.getByLabel("Project type").selectOption("web-app");
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toBeVisible();
	await expect(page.locator('[data-rule="README-PRESENT"]')).toBeVisible();
	expect(fetched).toEqual([]);
});

test("when the file of a group cannot be fetched, a check says so, and works once the connection is back", async ({
	page,
}) => {
	await serveRecorded(page, ["Durburz__interphase"]);
	await page.route(groupFile, (route) => route.abort());
	await page.goto("/");
	await page
		.getByLabel("Code URL")
		.fill("https://github.com/Durburz/interphase");
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("alert")).toContainText(
		"The code that runs the checks could not be loaded, so nothing was checked.",
	);
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toHaveCount(0);

	await page.unroute(groupFile);
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toBeVisible();
	await expect(page.getByRole("alert")).toHaveCount(0);
});
