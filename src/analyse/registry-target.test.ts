import { describe, expect, it } from "vitest";
import { classifyUrl } from "./classify.ts";
import { registryTarget } from "./registry-target.ts";

describe("registryTarget", () => {
	it.each([
		["https://www.npmjs.com/package/left-pad", "npm", "left-pad"],
		["https://www.npmjs.com/package/@scope/tool/v/1.2.3", "npm", "@scope/tool"],
		["https://pypi.org/project/requests/2.0.0/", "pypi", "requests"],
		["https://crates.io/crates/serde", "crates", "serde"],
		[
			"https://addons.mozilla.org/en-US/firefox/addon/ublock-origin/",
			"firefox-addons",
			"ublock-origin",
		],
		["https://modrinth.com/mod/sodium", "modrinth", "sodium"],
		["https://modrinth.com/project/AANobbMI", "modrinth", "AANobbMI"],
		[
			"https://hub.docker.com/r/someone/thing/tags",
			"docker-hub",
			"someone/thing",
		],
		["https://hub.docker.com/_/nginx", "docker-hub", "library/nginx"],
		[
			"https://hub.docker.com/repository/docker/someone/thing/general",
			"docker-hub",
			"someone/thing",
		],
	])("%s asks %s for %s", (url, service, name) => {
		expect(registryTarget(classifyUrl(url))).toEqual({ service, name });
	});

	it.each([
		"https://rubygems.org/gems/rails",
		"https://pkg.go.dev/github.com/spf13/cobra",
		"https://chromewebstore.google.com/detail/x/ddkjiahejlhfcafbddmgiahcphecmpfh",
		"https://www.curseforge.com/minecraft/mc-mods/jei",
		"https://ghcr.io/someone/thing",
		"https://github.com/someone/thing/releases",
		"https://someone.github.io/thing/",
		"https://www.npmjs.com/",
		"",
		"not a link",
	])("%s has no registry that shipshape reads", (url) => {
		expect(registryTarget(classifyUrl(url))).toBeUndefined();
	});
});
