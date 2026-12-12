import { describe, expect, it } from "vitest";
import { starterTemplates } from "../catalogue/templates.ts";
import { summariseReadme } from "./readme.ts";

const cra = starterTemplates
	.find((template) => template.id === "create-react-app")
	?.versions[0]?.lines.join("\n");

describe("starter templates (data self-tests)", () => {
	it("holds the starters the rules name, each with text and a source", () => {
		expect(starterTemplates.map((template) => template.id)).toEqual([
			"create-react-app",
			"vite-react",
			"vite-react-ts",
			"vite-vue",
			"vite-svelte",
			"next",
			"create-vue",
			"svelte",
			"astro",
			"angular",
			"expo",
			"flutter",
			"rails",
		]);
		for (const template of starterTemplates) {
			expect(template.versions.length).toBeGreaterThan(0);
			for (const version of template.versions) {
				expect(version.label).not.toBe("");
				expect(version.source).toMatch(/^https:\/\//);
				expect(version.lines.length).toBeGreaterThan(2);
			}
		}
	});

	it("recognises every starter text, unchanged, as its own template", () => {
		for (const template of starterTemplates) {
			for (const version of template.versions) {
				const match = summariseReadme(version.lines.join("\n")).template;
				expect(match, `${template.id} ${version.label}`).toMatchObject({
					overlap: 1,
					ownProseWords: 0,
				});
				expect(match?.distinctiveLines).toBeGreaterThan(0);
			}
		}
	});

	it("names each starter's text as that starter unless two starters share it", () => {
		for (const template of starterTemplates) {
			for (const version of template.versions) {
				const match = summariseReadme(version.lines.join("\n")).template;
				const owners = starterTemplates.filter((other) =>
					other.versions.some(
						(candidate) =>
							candidate.lines.join("\n") === version.lines.join("\n"),
					),
				);
				expect(owners.map((owner) => owner.id)).toContain(match?.id);
			}
		}
	});
});

describe("summariseReadme template match (synthetic READMEs)", () => {
	it("finds the starter again when the project name and version changed", () => {
		const angular = starterTemplates
			.find((template) => template.id === "angular")
			?.versions[0]?.lines.join("\n")
			.replace("# my-app", "# Recipe Box")
			.replace("version 0.0.0", "version 19.2.1");
		const match = summariseReadme(angular ?? "").template;
		expect(match?.id).toBe("angular");
		expect(match?.ownProseWords).toBe(0);
		expect(match?.overlap).toBeGreaterThan(0.9);
	});

	it("counts the author's own prose beside the starter text", () => {
		const own = Array.from({ length: 30 }, (_, i) => `word${i}x`).join(" ");
		const match = summariseReadme(`# My Shop\n\n${own}\n\n${cra}`).template;
		expect(match?.id).toBe("create-react-app");
		expect(match?.ownProseWords).toBe(30);
		expect(match?.overlap).toBeLessThan(1);
		expect(match?.overlap).toBeGreaterThan(0.8);
	});

	it("matches a single starter sentence, with a low overlap", () => {
		const text = [
			"# Weather Bot",
			"",
			"This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://example.com).",
			"",
			"It reads the forecast every morning and posts a short summary to a channel so the whole team knows what to wear.",
		].join("\n");
		const match = summariseReadme(text).template;
		expect(match?.id).toBe("next");
		expect(match?.distinctiveLines).toBe(1);
		expect(match?.overlap).toBeLessThan(0.5);
		expect(match?.ownProseWords).toBe(22);
	});

	it("does not take shared headings alone for a starter", () => {
		const text = [
			"# Shop",
			"",
			"## Getting Started",
			"",
			"Install the packages and start the server.",
			"",
			"## Learn More",
			"",
			"Read the wiki for the details.",
			"",
			"## Deploy on Vercel",
			"",
			"Push to main.",
		].join("\n");
		expect(summariseReadme(text).template).toBeUndefined();
	});

	it("gives nothing for a README with no words", () => {
		expect(summariseReadme("```\n\n```").template).toBeUndefined();
		expect(summariseReadme("# ").template).toBeUndefined();
	});
});
