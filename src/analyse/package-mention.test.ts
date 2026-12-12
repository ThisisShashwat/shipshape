import { describe, expect, it } from "vitest";
import { classifyUrl } from "./classify.ts";
import { namedInCommand } from "./package-mention.ts";
import { summariseReadme } from "./readme.ts";

// Every README here is hand-made (synthetic).
const named = (markdown: string, link: string) =>
	namedInCommand(classifyUrl(link), summariseReadme(markdown));

const block = (command: string, lang = "sh") =>
	`# Tool\n\nA small tool.\n\n## Install\n\n\`\`\`${lang}\n${command}\n\`\`\`\n`;

describe("a command that names the package or image a registry link is about", () => {
	it.each([
		[
			"a Docker Hub image in docker run",
			"https://hub.docker.com/r/ngc7331/derper",
			"docker run -d -e CF_Token=abcdefg -p 443:443 ngc7331/derper:latest",
			"image",
		],
		[
			"a Docker Hub image in a Compose file",
			"https://hub.docker.com/r/ngc7331/derper",
			"services:\n  derper:\n    image: ngc7331/derper",
			"image",
		],
		[
			"a Docker Hub image pulled from docker.io",
			"https://hub.docker.com/r/ngc7331/derper",
			"docker pull docker.io/ngc7331/derper",
			"image",
		],
		[
			"an official Docker image, by its short name",
			"https://hub.docker.com/_/nginx",
			"docker run -p 80:80 nginx",
			"image",
		],
		[
			"a GitHub Container Registry image",
			"https://ghcr.io/someone/thing",
			"docker pull ghcr.io/someone/thing:1.2",
			"image",
		],
		[
			"an npm package",
			"https://www.npmjs.com/package/left-pad",
			"npm i left-pad",
			"package",
		],
		[
			"an npm package with a version",
			"https://www.npmjs.com/package/left-pad",
			"npm install --save left-pad@1.3.0",
			"package",
		],
		[
			"a scoped npm package",
			"https://www.npmjs.com/package/@scope/pkg",
			"npm install @scope/pkg",
			"package",
		],
		[
			"a PyPI package",
			"https://pypi.org/project/my-tool/",
			"pip install my-tool",
			"package",
		],
		[
			"a PyPI package written with an underscore, in other case",
			"https://pypi.org/project/my-tool/",
			"pip install My_Tool",
			"package",
		],
		[
			"a PyPI package with a version",
			"https://pypi.org/project/my-tool/",
			"python -m pip install my-tool==1.2.0",
			"package",
		],
		[
			"a crate",
			"https://crates.io/crates/ripgrep",
			"cargo add ripgrep",
			"package",
		],
		[
			"a Packagist package",
			"https://packagist.org/packages/vendor/pkg",
			"composer require vendor/pkg",
			"package",
		],
		[
			"a gem",
			"https://rubygems.org/gems/rails",
			"gem install rails",
			"package",
		],
		[
			"a Go package",
			"https://pkg.go.dev/github.com/spf13/cobra",
			"go get github.com/spf13/cobra@latest",
			"package",
		],
	])("%s is found", (_, link, command, noun) => {
		const found = named(block(command), link);
		expect(found?.noun).toBe(noun);
		expect(command).toContain(found?.line.split("\n")[0] ?? "no line");
	});

	it("finds it in a code block of any language, and in a command written in running text", () => {
		expect(
			named(
				block(`import leftPad from "left-pad";`, "js"),
				"https://www.npmjs.com/package/left-pad",
			),
		).toMatchObject({ noun: "package" });
		expect(
			named(
				"# Tool\n\nInstall it with `pip install my-tool`, then run `my-tool`.\n",
				"https://pypi.org/project/my-tool/",
			),
		).toMatchObject({ line: "pip install my-tool" });
	});

	it("returns the line that names it, not the whole block", () => {
		const found = named(
			block("cd project\nnpm i left-pad\nnode index.js"),
			"https://www.npmjs.com/package/left-pad",
		);
		expect(found?.line).toBe("npm i left-pad");
	});

	it("cuts a very long line", () => {
		const found = named(
			block(`docker run ${"-e A=b ".repeat(40)}ngc7331/derper`),
			"https://hub.docker.com/r/ngc7331/derper",
		);
		expect(found?.line.length).toBe(120);
		expect(found?.line.endsWith("…")).toBe(true);
	});

	it("does not count the name in running text alone", () => {
		expect(
			named(
				"# Tool\n\nThe image ngc7331/derper on Docker Hub is built from this repository.\n",
				"https://hub.docker.com/r/ngc7331/derper",
			),
		).toBeUndefined();
		expect(
			named(
				"# Tool\n\nIt is published to npm as left-pad: see the package page.\n",
				"https://www.npmjs.com/package/left-pad",
			),
		).toBeUndefined();
	});

	it.each([
		[
			"a different name",
			"https://hub.docker.com/r/ngc7331/derper",
			"docker run other/derper",
		],
		[
			"the same owner with a longer image name",
			"https://hub.docker.com/r/ngc7331/derper",
			"docker run ngc7331/derper-extra",
		],
		[
			"a longer name that ends the same way",
			"https://www.npmjs.com/package/pad",
			"npm i left-pad",
		],
		[
			"a longer name that starts the same way",
			"https://www.npmjs.com/package/left-pad",
			"npm i left-pad-extra",
		],
		[
			"a file that begins with the name",
			"https://www.npmjs.com/package/left-pad",
			"node left-pad.js",
		],
		[
			"a longer PyPI name that starts the same way",
			"https://pypi.org/project/my-tool/",
			"pip install my-toolkit",
		],
		[
			"a Packagist package with only its second half",
			"https://packagist.org/packages/vendor/pkg",
			"composer require pkg",
		],
	])("does not count %s", (_, link, command) => {
		expect(named(block(command), link)).toBeUndefined();
	});

	it("has nothing to find for a link that is not a package or an image", () => {
		for (const link of [
			"https://o.github.io/r/",
			"https://chromewebstore.google.com/detail/name/abcdefghijklmnopabcdefghijklmnop",
			"https://addons.mozilla.org/en-US/firefox/addon/some-addon/",
			"https://github.com/o/r/releases/tag/v1",
			"",
		]) {
			expect(named(block("npm i some-addon\nnpm i r"), link), link).toBe(
				undefined,
			);
		}
	});

	it("does not read Maven coordinates, which a command does not write as the link does", () => {
		expect(
			named(
				block("mvn dependency:get -Dartifact=org.apache.commons:commons-lang3"),
				"https://central.sonatype.com/artifact/org.apache.commons/commons-lang3",
			),
		).toBeUndefined();
	});
});
