import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { webAppUrl } from "./catalogue/web-app.ts";

const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
	private?: boolean;
	homepage?: string;
	repository?: { type?: string; url?: string };
	license?: string;
};

describe("package.json", () => {
	it("is private: shipshape is not published to npm", () => {
		expect(pkg.private).toBe(true);
	});

	it("names the web app as its homepage and the public repository as its repository", () => {
		expect(pkg.homepage).toBe(webAppUrl);
		expect(pkg.repository).toEqual({
			type: "git",
			url: "git+https://github.com/ThisisShashwat/shipshape.git",
		});
	});

	it("claims no license: none has been chosen", () => {
		expect(pkg.license).toBeUndefined();
	});
});
