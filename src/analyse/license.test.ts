import { describe, expect, it } from "vitest";
import { openLicenseIds } from "../catalogue/licenses.ts";
import { classifyLicense, type LicenseKind } from "./license.ts";

describe("classifyLicense", () => {
	it.each([
		"MIT",
		"Apache-2.0",
		"ISC",
		"0BSD",
		"Unlicense",
		"CC0-1.0",
		"MPL-2.0",
		"BSD-2-Clause",
		"BSD-3-Clause",
		"BSD-3-Clause-Clear",
		"BSD-4-Clause",
		"GPL-2.0",
		"GPL-3.0",
		"GPL-3.0-only",
		"GPL-3.0-or-later",
		"GPL-2.0+",
		"LGPL-2.1",
		"LGPL-3.0-or-later",
		"AGPL-3.0",
		"AGPL-3.0-only",
		"CC-BY-4.0",
		"CC-BY-SA-4.0",
		"CC-BY-3.0",
		"EPL-2.0",
		"Zlib",
		"BSL-1.0",
		"OFL-1.1",
		"WTFPL",
		"CERN-OHL-P-2.0",
		"CERN-OHL-S-2.0",
		"CERN-OHL-W-2.0",
		"CERN-OHL-1.2",
		"SHL-0.51",
		"TAPR-OHL-1.0",
	])("%s is open", (id) => {
		expect(classifyLicense(id)).toBe("open");
	});

	it.each(["mit", "apache-2.0", "gpl-3.0-or-later", "cc0-1.0"])(
		"%s is open whatever its case",
		(id) => {
			expect(classifyLicense(id)).toBe("open");
		},
	);

	it.each([
		"CC-BY-ND-4.0",
		"CC-BY-NC-ND-4.0",
		"CC-BY-ND-3.0",
		"cc-by-nc-nd-4.0",
	])("%s forbids a changed version", (id) => {
		expect(classifyLicense(id)).toBe("no-derivatives");
	});

	it.each([
		"CC-BY-NC-4.0",
		"CC-BY-NC-SA-4.0",
		"CC-BY-NC-3.0",
		"PolyForm-Noncommercial-1.0.0",
		"PolyForm-Strict-1.0.0",
	])("%s forbids commercial use", (id) => {
		expect(classifyLicense(id)).toBe("non-commercial");
	});

	it.each([
		"LicenseRef-proprietary",
		"Elastic-2.0",
		"SSPL-1.0",
		"Some-Made-Up-1.0",
		"CERN-OHL-S-3.0",
		"",
	])("%j is not on the lists", (id) => {
		expect(classifyLicense(id)).toBe("unknown");
	});

	it("ignores spaces around the id", () => {
		expect(classifyLicense("  MIT ")).toBe("open");
	});

	it("is not fooled by an id that only contains a known one", () => {
		expect(classifyLicense("NOT-MIT")).toBe("unknown");
		expect(classifyLicense("MIT-extra-terms")).toBe("unknown");
	});

	it("every id in the open list classifies as open (no typo, no clash with a family)", () => {
		const kinds: LicenseKind[] = openLicenseIds.map(classifyLicense);
		expect(kinds.every((kind) => kind === "open")).toBe(true);
	});
});
