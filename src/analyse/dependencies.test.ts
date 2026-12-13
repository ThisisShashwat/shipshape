import { describe, expect, it } from "vitest";
import {
	declaredPackages,
	packageJsonNames,
	requirementsNames,
	runtimePackages,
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

describe("runtimePackages", () => {
	const text = (body: string) => ({
		ok: true as const,
		text: body,
		truncated: false,
	});

	it("takes the dependencies and peer dependencies of a package.json, and leaves the tools that build and check it", () => {
		expect(
			runtimePackages({
				"package.json": text(
					JSON.stringify({
						dependencies: { Express: "4" },
						devDependencies: { husky: "9", prettier: "3" },
						peerDependencies: { vue: "3" },
						optionalDependencies: { fsevents: "*" },
					}),
				),
			}),
		).toEqual(["express", "vue"]);
	});

	it("takes a plain requirements.txt, and not the file of a project's tests or tools", () => {
		expect(
			runtimePackages({
				"requirements.txt": text("flask\nrequests>=2"),
				"api/requirements.txt": text("uvicorn"),
				"requirements-dev.txt": text("pytest"),
				"requirements/test.txt": text("tox"),
			}),
		).toEqual(["flask", "requests", "uvicorn"]);
	});

	it("is nothing for files that could not be read, and each name once", () => {
		expect(
			runtimePackages({
				"package.json": { ok: false, why: { reason: "not-found" } },
				"requirements.txt": text("flask"),
				"api/requirements.txt": text("flask"),
			}),
		).toEqual(["flask"]);
	});
});
