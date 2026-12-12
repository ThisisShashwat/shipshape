// Takes docs/screenshot.png: the Check page of the built web app after checking a recorded project.
//
//   npm run build
//   node scripts/take-screenshot.ts
//
// The app runs from dist/ and every request it makes to GitHub is answered from the recordings in
// fixtures/ (the same way the end-to-end tests do it), so the picture shows real answers about a
// real public project and needs no network. It writes the file in place. Not part of the test suite.
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { preview } from "vite";
import { serveRecorded } from "../e2e/recorded.ts";

const output = fileURLToPath(
	new URL("../docs/screenshot.png", import.meta.url),
);
const project = "ramazancetinkaya/snake-game";
const size = { width: 1200, height: 900 };

const server = await preview({
	preview: { port: 4175, strictPort: true, host: "localhost" },
});
const browser = await chromium.launch();
try {
	const page = await browser.newPage({ viewport: size, colorScheme: "light" });
	await serveRecorded(page, ["ramazancetinkaya__snake-game"]);
	await page.goto("http://localhost:4175/");
	await page.getByLabel("Code URL").fill(`https://github.com/${project}`);
	await page
		.getByLabel("Playable URL")
		.fill("https://ramazancetinkaya.github.io/snake-game/");
	await page
		.getByLabel("Description")
		.fill(
			"A browser game where you steer a snake around the board to eat food and grow longer.",
		);
	await page.getByRole("button", { name: "Check" }).click();
	const verdict = page.getByRole("heading", { name: /^Verdict:/ });
	await verdict.waitFor();
	await verdict.evaluate((heading) =>
		heading.scrollIntoView({ block: "start" }),
	);
	await page.screenshot({ path: output });
	console.log(`wrote ${output}`);
} finally {
	await browser.close();
	await new Promise<void>((done) => server.httpServer.close(() => done()));
}
