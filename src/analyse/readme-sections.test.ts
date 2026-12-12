import { describe, expect, it } from "vitest";
import { summariseReadme } from "./readme.ts";

// Every README here is hand-made (synthetic).
const section = (markdown: string, heading: string) => {
	const found = summariseReadme(markdown).sections.find(
		(candidate) => candidate.heading === heading,
	);
	if (!found) throw new Error(`no section ${heading}`);
	return found;
};

describe("the rows of tables in a section", () => {
	const table =
		"| Browser | Steps |\n|---|---|\n| Chrome | Open the extensions page. |\n| Firefox | Open the debugging page. |\n";

	it("counts every row of a table, the header row included", () => {
		expect(section(`# T\n\n## Install\n\n${table}`, "Install").tableRows).toBe(
			3,
		);
	});

	it("counts the rows of tables in subsections for the sections above them", () => {
		const readme = `# T\n\n## Install\n\n### Chrome\n\n${table}\n### Other\n\n${table}`;
		expect(section(readme, "Install").tableRows).toBe(6);
		expect(section(readme, "Chrome").tableRows).toBe(3);
	});

	it("is 0 for a section with no table, and a table is not counted above its heading", () => {
		const readme = `# T\n\n${table}\n## Install\n\nRun it.\n`;
		expect(section(readme, "Install").tableRows).toBe(0);
	});
});
