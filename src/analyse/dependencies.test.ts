import { describe, expect, it } from "vitest";
import {
	declaredPackages,
	packageJsonNames,
	requirementsNames,
} from "./dependencies.ts";

// All manifests here are hand-made (synthetic).
describe("packageJsonNames", () => {
	it("lists every dependency group, in lower case", () => {
		const text = JSON.stringify({
			dependencies: { React: "^18", "react-dom": "^18" },
			devDependencies: { vite: "^5" },
			peerDependencies: { "@scope/Pkg": "*" },
			optionalDependencies: { fsevents: "*" },
			scripts: { build: "vite build" },
		});
		expect(packageJsonNames(text)).toEqual([
			"react",
			"react-dom",
			"vite",
			"@scope/pkg",
			"fsevents",
		]);
	});

	it("gives nothing for text that is not JSON, or has no groups", () => {
		expect(packageJsonNames("{ not json")).toEqual([]);
		expect(packageJsonNames("{}")).toEqual([]);
		expect(packageJsonNames('{"dependencies": 3}')).toEqual([]);
	});
});

describe("requirementsNames", () => {
	it("takes the name before a version, extras or a marker", () => {
		const text = [
			"# web",
			"Flask==3.0.0",
			"requests>=2.31  # http",
			"uvicorn[standard]~=0.30",
			"numpy; python_version >= '3.9'",
			"",
			"-r other.txt",
			"--index-url https://example.com",
			"python-dotenv",
		].join("\n");
		expect(requirementsNames(text)).toEqual([
			"flask",
			"requests",
			"uvicorn",
			"numpy",
			"python-dotenv",
		]);
	});

	it("reads Windows line endings", () => {
		expect(requirementsNames("flask\r\nrich\r\n")).toEqual(["flask", "rich"]);
	});
});

describe("declaredPackages", () => {
	it("joins the packages of package.json and requirements files, once each", () => {
		const names = declaredPackages({
			"package.json": {
				ok: true,
				text: '{"dependencies":{"express":"4"}}',
				truncated: false,
			},
			"api/requirements.txt": {
				ok: true,
				text: "flask\nexpress",
				truncated: false,
			},
			"go.mod": {
				ok: true,
				text: "require github.com/x/y v1",
				truncated: false,
			},
			"other/package.json": { ok: false, why: { reason: "not-found" } },
		});
		expect(names).toEqual(["express", "flask"]);
	});
});
