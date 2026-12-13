import { expect, test } from "@playwright/test";
import { serveRecorded } from "./recorded.ts";

// A report is printed (or saved as a PDF) by reviewers and makers. The screen's colours must not
// reach the paper: from the dark theme the text is near white, and a browser leaves the dark page
// background out of the print, so the report came out as pale grey on white. On paper the report is
// alone: no form, no menu, no buttons, and no result is cut between two pages.
test.use({ reducedMotion: "reduce" });

for (const scheme of ["light", "dark"] as const) {
	test(`the report prints in dark ink on white from the ${scheme} theme, without the controls`, async ({
		page,
	}) => {
		await serveRecorded(page, ["pod4g__hiper", "registries"]);
		await page.emulateMedia({ colorScheme: scheme });
		await page.goto("/");
		await page.getByLabel("Code URL").fill("https://github.com/pod4g/hiper");
		await page.getByRole("button", { name: "Check" }).click();
		await expect(
			page.getByRole("heading", { name: /^Verdict:/ }),
		).toBeVisible();

		await page.emulateMedia({ media: "print", colorScheme: scheme });
		const printed = await page.evaluate(() => {
			const style = (selector: string) => {
				const element = document.querySelector(selector);
				return element ? getComputedStyle(element) : undefined;
			};
			const channels = (colour: string) =>
				(colour.match(/\d+/g) ?? []).slice(0, 3).map(Number);
			return {
				ink: channels(getComputedStyle(document.body).color),
				paper: channels(getComputedStyle(document.body).backgroundColor),
				hidden: ["form", "nav", ".actions", ".intro", ".answers"].map(
					(selector) => [selector, style(selector)?.display],
				),
				stamp: style(".banner .print-only")?.display,
				stampText: document.querySelector(".banner .print-only")?.textContent,
				heading: style(".banner h2")?.display,
				rowBreak: style(".result")?.breakInside,
			};
		});

		// Dark ink: every channel under a third of the range; white paper: every channel at the top.
		for (const channel of printed.ink) expect(channel).toBeLessThan(85);
		expect(printed.paper).toEqual([255, 255, 255]);
		for (const [selector, display] of printed.hidden) {
			expect(display, selector).toBe("none");
		}
		expect(printed.stamp).toBe("block");
		expect(printed.stampText).toContain("https://github.com/pod4g/hiper");
		expect(printed.heading).not.toBe("none");
		expect(printed.rowBreak).toBe("avoid");

		// On the screen the stamp is not there: the report is not said twice.
		await page.emulateMedia({ media: "screen", colorScheme: scheme });
		await expect(page.locator(".banner .print-only")).toBeHidden();
		await expect(page.locator("form")).toBeVisible();
	});
}
