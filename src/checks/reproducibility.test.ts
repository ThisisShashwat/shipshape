import { describe, expect, it } from "vitest";
import { ruleById } from "../catalogue/index.ts";
import { starterTemplates } from "../catalogue/templates.ts";
import type { Why } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type { Outcome } from "../model/outcome.ts";
import { reproducibilityChecks } from "./reproducibility.ts";
import {
	contextOf,
	failed,
	read,
	readmeOf,
	repoFacts,
	treeOf,
} from "./test-facts.ts";

// Every README and file list here is hand-made (synthetic).
function run(id: string, overrides: Partial<Facts>) {
	const check = reproducibilityChecks[id];
	if (!check) throw new Error(`no check ${id}`);
	return check(
		contextOf({
			repo: read(repoFacts()),
			readme: readmeOf("# T\n\nA small tool for people."),
			tree: read(treeOf("README.md")),
			...overrides,
		}),
	);
}

const withFiles = (id: string, ...paths: string[]) =>
	run(id, { tree: read(treeOf(...paths)) });

const evidenceText = (outcome: Outcome) =>
	"evidence" in outcome
		? outcome.evidence.map((e) => `${e.label}: ${e.value}`).join("\n")
		: "";

describe("REPRO-DEPS", () => {
	it.each([
		["Python with requirements.txt", ["app.py", "requirements.txt"]],
		["Python with pyproject.toml", ["app.py", "pyproject.toml"]],
		[
			"Python with a manifest in a folder",
			["api/app.py", "api/requirements-dev.txt"],
		],
		["TypeScript with package.json", ["src/a.ts", "package.json"]],
		["Rust with Cargo.toml", ["src/main.rs", "Cargo.toml"]],
		["Go with go.mod", ["main.go", "go.mod"]],
		["Java with a Gradle file", ["src/A.java", "build.gradle.kts"]],
		["Kotlin with a Maven file", ["src/A.kt", "pom.xml"]],
		["Ruby with a Gemfile", ["app.rb", "Gemfile"]],
		["PHP with composer.json", ["index.php", "composer.json"]],
		["C# with a project file", ["Program.cs", "App.csproj"]],
		[
			"a Unity project with its package manifest",
			["Assets/Scripts/Player.cs", "Packages/manifest.json"],
		],
		["Dart with pubspec.yaml", ["lib/main.dart", "pubspec.yaml"]],
		["C with a Makefile", ["main.c", "Makefile"]],
		["C++ with CMake", ["main.cpp", "CMakeLists.txt"]],
		// A library for Arduino boards names what it needs in its Library Manager manifest, a project
		// for PlatformIO in its platformio.ini (found on 23 real Arduino libraries, none with a Makefile).
		[
			"an Arduino library with its manifest",
			["src/Sensor.cpp", "src/Sensor.h", "library.properties"],
		],
		["a PlatformIO library with its manifest", ["src/a.cpp", "library.json"]],
		["a PlatformIO project", ["src/main.cpp", "platformio.ini"]],
	])("%s is met", (_, paths) => {
		const result = withFiles("REPRO-DEPS", ...paths);
		expect(result.kind).toBe("met");
		expect(result).toMatchObject({
			summary: expect.stringContaining("The dependencies are declared"),
		});
	});

	it.each([
		["Python", ["app.py"], "requirements.txt or pyproject.toml"],
		["TypeScript", ["src/a.ts"], "package.json"],
		["JavaScript", ["index.js"], "package.json"],
		["Rust", ["main.rs"], "Cargo.toml"],
		["Go", ["main.go"], "go.mod"],
		["Java", ["A.java"], "pom.xml or build.gradle"],
		["C", ["main.c"], "CMakeLists.txt or a Makefile"],
	])(
		"%s files with no dependency file are not met",
		(language, paths, file) => {
			const result = withFiles("REPRO-DEPS", ...paths);
			expect(result).toMatchObject({
				kind: "notMet",
				summary: `The repository has ${language} files but no ${file}, so someone cannot install what the project needs with one command.`,
			});
		},
	);

	describe("a language with a file or two in a project of another", () => {
		const swift = Array.from({ length: 25 }, (_, i) => `App/View${i}.swift`);

		it("asks for no dependency file of its own: a script beside a Swift app", () => {
			expect(
				withFiles("REPRO-DEPS", ...swift, "scripts/export.js"),
			).toMatchObject({ kind: "notApplicable" });
		});

		it("is still asked for when it has three files, or a tenth of the source files", () => {
			expect(
				withFiles("REPRO-DEPS", ...swift, "a.js", "b.js", "c.js").kind,
			).toBe("notMet");
			expect(
				withFiles("REPRO-DEPS", "a.js", "b.js", "x.py", ...swift.slice(0, 7))
					.kind,
			).toBe("notMet");
			expect(withFiles("REPRO-DEPS", "only.js").kind).toBe("notMet");
		});

		it("does not hide a missing file of the language that is the project", () => {
			const python = Array.from({ length: 12 }, (_, i) => `src/m${i}.py`);
			const result = withFiles("REPRO-DEPS", ...python, "tools/one.js");
			expect(result).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("has Python files but no"),
			});
		});

		it("still shows the strays among the source files when another language lacks its file", () => {
			const python = Array.from({ length: 12 }, (_, i) => `src/m${i}.py`);
			const result = withFiles("REPRO-DEPS", ...python, "tools/one.js");
			expect(evidenceText(result)).toContain(
				"Source files: Python 12, JavaScript 1",
			);
		});
	});

	describe("a Windows tool of PowerShell scripts", () => {
		// Hand-made: twelve scripts and one Python helper. The scripts count among the source files, so the helper is a stray.
		const scripts = Array.from({ length: 12 }, (_, i) => `tools/Step${i}.ps1`);

		it("needs no file for the one Python helper beside them", () => {
			expect(
				withFiles("REPRO-DEPS", ...scripts, "tools/pack.py"),
			).toMatchObject({ kind: "notApplicable" });
		});

		it("still asks for a requirements file when Python is a real share", () => {
			const python = Array.from({ length: 6 }, (_, i) => `src/m${i}.py`);
			expect(
				withFiles("REPRO-DEPS", ...scripts.slice(0, 6), ...python).kind,
			).toBe("notMet");
		});
	});

	it.each([
		["a source file", ["src/main.cxx"]],
		["headers", ["include/a.hh", "include/b.hxx"]],
	])("C++ %s with no build file are not met", (_, paths) => {
		expect(withFiles("REPRO-DEPS", ...paths)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("C++ files but no"),
		});
	});

	it("plain HTML, CSS and JavaScript pages need no dependency file", () => {
		const result = withFiles(
			"REPRO-DEPS",
			"index.html",
			"style.css",
			"main.js",
		);
		expect(result).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("plain web pages"),
		});
	});

	describe("a Haskell app with a few helper files of other languages", () => {
		// Hand-made, in the shape of a desktop app with a C helper and Python scripts beside its Haskell.
		const app = Array.from({ length: 60 }, (_, i) => `src/Aya/M${i}.hs`);
		const helpers = ["cbits/a.c", "cbits/b.c", "cbits/c.c", "scripts/x.py"];

		it("counts the Haskell, so a few C and Python files beside it are not projects of their own", () => {
			const result = withFiles("REPRO-DEPS", ...app, ...helpers, "aya.cabal");
			expect(result).toMatchObject({
				kind: "notApplicable",
				summary: expect.stringContaining("need no dependency file"),
			});
		});

		it("still asks for the file of a language that is a real share of the project", () => {
			const c = Array.from({ length: 30 }, (_, i) => `native/n${i}.c`);
			expect(
				withFiles("REPRO-DEPS", ...app.slice(0, 40), ...c, "aya.cabal").kind,
			).toBe("notMet");
		});
	});

	describe("an Elixir site with a few scripts of other languages", () => {
		// Hand-made, in the shape of a Phoenix app with a helper script folder.
		const app = Array.from({ length: 60 }, (_, i) => `lib/app/m${i}.ex`);
		const scripts = ["scripts/a.py", "scripts/b.py", "scripts/c.py"];

		it("needs mix.exs, and the few Python scripts beside it need nothing", () => {
			const result = withFiles("REPRO-DEPS", ...app, ...scripts, "mix.exs");
			expect(result).toMatchObject({
				kind: "met",
				summary: expect.stringContaining("mix.exs"),
			});
		});

		it("names Elixir alone when mix.exs is missing", () => {
			const result = withFiles("REPRO-DEPS", ...app, ...scripts);
			expect(result).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("has Elixir files but no mix.exs"),
			});
			expect(result.summary).not.toContain("Python");
		});

		it("still asks a project of mostly Python files for requirements.txt", () => {
			const python = Array.from({ length: 6 }, (_, i) => `src/m${i}.py`);
			const result = withFiles("REPRO-DEPS", ...python, "mix.exs", "lib/a.ex");
			expect(result).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("Python"),
			});
		});
	});

	describe("an ASP.NET site serves the folder wwwroot to the browser", () => {
		// Hand-made, in the shape of the web template: C# pages and controllers, and the jQuery,
		// Bootstrap and page scripts the template copies into wwwroot.
		const site = [
			"Program.cs",
			"Controllers/HomeController.cs",
			"Views/Home/Index.cshtml",
			"Site.csproj",
			"wwwroot/js/site.js",
			"wwwroot/lib/jquery/dist/jquery.js",
			"wwwroot/lib/bootstrap/dist/js/bootstrap.js",
			"wwwroot/lib/bootstrap/dist/js/bootstrap.bundle.js",
			"wwwroot/lib/jquery-validation/dist/jquery.validate.js",
			"wwwroot/lib/jquery-validation-unobtrusive/jquery.validate.unobtrusive.js",
			"wwwroot/css/site.css",
		];

		it("needs the .csproj file and not package.json", () => {
			const result = withFiles("REPRO-DEPS", ...site);
			expect(result).toMatchObject({
				kind: "met",
				summary: expect.stringContaining("Site.csproj"),
			});
		});

		it("names C# alone when the .csproj file is missing", () => {
			const result = withFiles(
				"REPRO-DEPS",
				...site.filter((path) => path !== "Site.csproj"),
			);
			expect(result).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("has C# files but no .csproj"),
			});
			expect(result.summary).not.toContain("JavaScript");
		});

		it("does not excuse a JavaScript project's own folder", () => {
			const result = withFiles(
				"REPRO-DEPS",
				"src/a.js",
				"src/b.js",
				"src/c.js",
				"src/d.js",
			);
			expect(result.kind).toBe("notMet");
		});
	});

	describe("a site whose pages are written in PHP serves its JavaScript to the browser", () => {
		const site = [
			"index.php",
			"includes/header.php",
			"js/app.js",
			"js/form.js",
		];

		it("needs composer.json and not package.json", () => {
			const result = withFiles("REPRO-DEPS", ...site, "composer.json");
			expect(result).toMatchObject({
				kind: "met",
				summary: expect.stringContaining("composer.json"),
			});
		});

		it("names PHP alone when composer.json is missing", () => {
			const result = withFiles("REPRO-DEPS", ...site);
			expect(result).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("has PHP files but no composer.json"),
			});
			expect(result.summary).not.toContain("JavaScript");
		});

		it("does not excuse a Python project's JavaScript", () => {
			const python = Array.from({ length: 6 }, (_, i) => `src/m${i}.py`);
			const result = withFiles(
				"REPRO-DEPS",
				...python,
				"requirements.txt",
				"js/a.js",
				"js/b.js",
				"js/c.js",
			);
			expect(result).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining(
					"has JavaScript files but no package.json",
				),
			});
		});
	});

	it("languages with no convention need no dependency file", () => {
		expect(withFiles("REPRO-DEPS", "main.lua", "run.sh").kind).toBe(
			"notApplicable",
		);
		expect(withFiles("REPRO-DEPS", "README.md").kind).toBe("notApplicable");
	});

	it("C# files with no project file say what would do, a Unity manifest included, and read as a sentence", () => {
		const result = withFiles("REPRO-DEPS", "Assets/Player.cs");
		expect(result).toMatchObject({
			kind: "notMet",
			summary:
				"The repository has C# files but no .csproj file (or Packages/manifest.json for a Unity project), so someone cannot install what the project needs with one command.",
		});
	});

	it("only a manifest.json in a Packages folder at the top is Unity's: any other is not a dependency file", () => {
		for (const path of ["Assets/Packages/manifest.json", "ext/manifest.json"]) {
			expect(withFiles("REPRO-DEPS", "Assets/Player.cs", path).kind).toBe(
				"notMet",
			);
		}
	});

	it("a browser extension's manifest.json is not a dependency file", () => {
		const result = withFiles("REPRO-DEPS", "background.ts", "manifest.json");
		expect(result.kind).toBe("notMet");
	});

	it("names only the languages that lack their file", () => {
		const result = withFiles(
			"REPRO-DEPS",
			"api/app.py",
			"web/a.ts",
			"package.json",
		);
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("has Python files but no"),
		});
	});

	it("ignores folders of other people's code", () => {
		const result = withFiles(
			"REPRO-DEPS",
			"node_modules/x/index.js",
			"main.py",
			"requirements.txt",
		);
		expect(result.kind).toBe("met");
		expect(evidenceText(result)).toContain("Source files: Python 1");
	});

	it("a vendored copy of other people's code in another language asks for no file of its own", () => {
		const result = withFiles(
			"REPRO-DEPS",
			"main.py",
			"pyproject.toml",
			"vendor-src/upstream/app/models/user.rb",
			"vendor-src/server/main.go",
		);
		expect(result.kind).toBe("met");
		expect(evidenceText(result)).toContain("Source files: Python 1");
	});

	it("a cut file list makes a missing file a warning, with the caveat", () => {
		const result = run("REPRO-DEPS", {
			tree: read({ ...treeOf("app.py"), truncated: true }),
		});
		expect(result).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("cut by GitHub"),
		});
	});

	it("shows the source files and the dependency files as evidence", () => {
		const result = withFiles("REPRO-DEPS", "a.py", "b.py", "requirements.txt");
		expect(evidenceText(result)).toBe(
			"Source files: Python 2\nDependency files: requirements.txt",
		);
		const missing = withFiles("REPRO-DEPS", "a.py");
		expect(evidenceText(missing)).toBe(
			"Source files: Python 1\nDependency files: none",
		);
	});

	it("is unavailable when the file list could not be read", () => {
		const why: Why = { reason: "timeout" };
		expect(run("REPRO-DEPS", { tree: failed(why) })).toMatchObject({
			kind: "unavailable",
			why,
		});
	});
});

describe("REPRO-ENV", () => {
	const keyReadme =
		"# T\n\nSet your API key in a .env file before you start the app.\n";

	it("a README that mentions a key with no example is a warning", () => {
		const result = run("REPRO-ENV", { readme: readmeOf(keyReadme) });
		expect(result).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("no .env.example and no example values"),
		});
	});

	it.each([
		".env.example",
		".env.sample",
		"config.example.json",
		"api/.env.template",
		"example.env",
		".env.local.example",
	])("%s is an example file", (path) => {
		const result = run("REPRO-ENV", {
			readme: readmeOf(keyReadme),
			tree: read(treeOf("README.md", path)),
		});
		expect(result).toMatchObject({
			kind: "met",
			summary: `The settings the README mentions come with example values (${path}).`,
		});
	});

	it("example values in a README code block are enough", () => {
		const result = run("REPRO-ENV", {
			readme: readmeOf(
				`${keyReadme}\n\`\`\`\nAPI_KEY=your-key-here\nPORT=3000\n\`\`\`\n`,
			),
		});
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("a code block in the README"),
		});
	});

	it.each([
		[
			"a Docker -e flag on its own line",
			"docker run \\\n  -e CF_Token=abcdefg \\\n  me/app",
		],
		["a Docker -e flag in one line", "docker run -e api_key=abc me/app"],
		["a Docker --env flag", "docker run --env API_KEY=abc me/app"],
		[
			"a Docker --env flag with an equals sign",
			"docker run --env=API_KEY=abc me/app",
		],
		["a Compose environment list", "environment:\n  - API_KEY=abc"],
	])("%s is an example of settings", (_name, block) => {
		const result = run("REPRO-ENV", {
			readme: readmeOf(`${keyReadme}\n\`\`\`sh\n${block}\n\`\`\`\n`),
		});
		expect(result.kind).toBe("met");
	});

	it("a command with other flags or a plain assignment in lower case is not an example of settings", () => {
		for (const block of [
			"docker run -p 80:80 -v /data:/data me/app",
			"npm run build -e production",
			"x=1",
		]) {
			const result = run("REPRO-ENV", {
				readme: readmeOf(`${keyReadme}\n\`\`\`sh\n${block}\n\`\`\`\n`),
			});
			expect(result.kind, block).toBe("borderline");
		}
	});

	it("a code block of ordinary commands is not an example of settings", () => {
		const result = run("REPRO-ENV", {
			readme: readmeOf(`${keyReadme}\n\`\`\`\nnpm start\n\`\`\`\n`),
		});
		expect(result.kind).toBe("borderline");
	});

	it("a README that mentions no settings or keys is met", () => {
		expect(run("REPRO-ENV", {})).toMatchObject({
			kind: "met",
			summary: "The README mentions no settings or keys that need documenting.",
		});
	});

	it("a committed .env is a warning, whatever the README says", () => {
		const result = run("REPRO-ENV", {
			tree: read(treeOf("README.md", ".env", ".env.example")),
		});
		expect(result).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("A .env file is committed"),
		});
		expect(evidenceText(result)).toContain("Committed .env file: .env");
	});

	it("names what the README mentions", () => {
		const result = run("REPRO-ENV", {
			readme: readmeOf(
				"# T\n\nCreate a token and a secret, then start the app.\n",
			),
		});
		expect(evidenceText(result)).toContain(
			"The README mentions: token, secret",
		);
	});

	it.each([
		"An optional GitHub token, kept only in your browser, raises the request limit.",
		"Put a GitHub token in the `GITHUB_TOKEN` environment variable for a higher request limit.",
		"It works without a token.",
	])("a key the README calls optional needs no example file: %s", (line) => {
		const result = run("REPRO-ENV", { readme: readmeOf(`# T\n\n${line}\n`) });
		expect(result).toMatchObject({
			kind: "met",
			summary: "The README mentions no settings or keys that need documenting.",
		});
		expect(evidenceText(result)).toContain(
			"The README mentions: token (optional, or not needed)",
		);
	});

	it.each([
		// the README of a static currency converter that uses a free public API
		"A converter that fetches live exchange rates without requiring an API key.",
		"It needs no exchange account, API keys or database.",
		"It requires no ElevenLabs account or API key.",
	])(
		"a project that says it needs no key or account needs no example file: %s",
		(line) => {
			const result = run("REPRO-ENV", { readme: readmeOf(`# T\n\n${line}\n`) });
			expect(result).toMatchObject({
				kind: "met",
				summary:
					"The README mentions no settings or keys that need documenting.",
			});
		},
	);

	it("a key the README requires still needs one, and an optional one beside it is only shown", () => {
		const result = run("REPRO-ENV", {
			readme: readmeOf(
				"# T\n\nCreate a secret before you start. An optional token raises the limit.\n",
			),
		});
		expect(result).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("(secret)"),
		});
		expect(evidenceText(result)).toContain(
			"The README mentions: token (optional, or not needed), secret",
		);
	});

	it("steps aside with no README, and is unavailable when the files cannot be read", () => {
		expect(
			run("REPRO-ENV", { readme: failed({ reason: "not-found" }) }).kind,
		).toBe("notApplicable");
		expect(run("REPRO-ENV", { tree: failed({ reason: "timeout" }) }).kind).toBe(
			"unavailable",
		);
	});
});

describe("REPRO-MINIMAL", () => {
	const question = ruleById.get("REPRO-MINIMAL")?.question;
	const installReadme =
		"# T\n\nA tool for notes.\n\n## Installation\n\n```bash\nnpm install\nnpm start\n```\n";

	it("asks, with the evidence label the catalogue names", () => {
		const result = run("REPRO-MINIMAL", { readme: readmeOf(installReadme) });
		expect(result.kind).toBe("needsPerson");
		expect(
			"evidence" in result ? result.evidence.map((e) => e.label) : [],
		).toEqual(question?.evidence);
	});

	it("lists the commands under the setup and usage headings", () => {
		const result = run("REPRO-MINIMAL", { readme: readmeOf(installReadme) });
		expect(evidenceText(result)).toContain(
			"Commands in the setup and usage sections:\n  npm install\n  npm start",
		);
		expect(result).toMatchObject({
			summary: expect.stringContaining(
				"The README has 2 set-up or run command lines.",
			),
		});
	});

	it("falls back to the commands found anywhere when no section is named for them", () => {
		const result = run("REPRO-MINIMAL", {
			readme: readmeOf(
				"# T\n\nA tool.\n\n## Notes\n\n```bash\npip install flask\n```\n",
			),
		});
		expect(evidenceText(result)).toContain("  pip install flask");
	});

	it("counts the line that adds a library as a dependency as its set-up: an R package's install.packages", () => {
		const result = run("REPRO-MINIMAL", {
			readme: readmeOf(
				'# T\n\nAn R package.\n\n```r\ninstall.packages("unikn")\n```\n',
			),
		});
		expect(evidenceText(result)).toContain('  install.packages("unikn")');
		expect(result).toMatchObject({
			summary: expect.stringContaining("1 set-up or run command line"),
		});
	});

	it("counts commands written in the text with no fence: the line after a colon", () => {
		const result = run("REPRO-MINIMAL", {
			readme: readmeOf(
				"# T\n\nA tool for notes.\n\n## How to use\n\n1. Install the connector:\n   pip install mysql-connector-python\n2. Run the program:\n   python notes.py\n",
			),
		});
		expect(result).toMatchObject({
			summary: expect.stringContaining(
				"The README has 2 set-up or run command lines.",
			),
		});
		expect(evidenceText(result)).toContain(
			"  pip install mysql-connector-python\n  python notes.py",
		);
	});

	it("does not count the commands in the text of a starter's unchanged README", () => {
		const cra =
			starterTemplates
				.find((template) => template.id === "create-react-app")
				?.versions[0]?.lines.join("\n") ?? "";
		expect(cra).toContain("npm start");
		const result = run("REPRO-MINIMAL", { readme: readmeOf(cra) });
		expect(result).toMatchObject({
			summary: expect.stringContaining(
				"The README has no set-up or run commands.",
			),
		});
	});

	it("shows the results of the related rules, with their wording", () => {
		const result = run("REPRO-MINIMAL", {
			readme: readmeOf(installReadme),
			tree: read(treeOf("README.md", "app.py")),
		});
		const text = evidenceText(result);
		expect(text).toContain(
			'README-SETUP: met, The section "Installation" explains the setup',
		);
		expect(text).toContain(
			"README-RUN: met, The README shows how to start the project (npm start).",
		);
		expect(text).toContain(
			"REPRO-DEPS: not met, The repository has Python files but no",
		);
		expect(text).toContain(
			"REPRO-ENV: met, The README mentions no settings or keys",
		);
	});

	it("says when there are no commands", () => {
		const result = run("REPRO-MINIMAL", {
			readme: readmeOf("# T\n\nA tool for notes.\n"),
		});
		expect(result).toMatchObject({
			summary: expect.stringContaining(
				"The README has no set-up or run commands.",
			),
		});
		expect(evidenceText(result)).toContain(
			"No commands were found in a setup or usage section.",
		);
	});

	it("shows at most 15 command lines and counts the rest", () => {
		const lines = Array.from({ length: 20 }, (_, i) => `npm run step${i}`).join(
			"\n",
		);
		const result = run("REPRO-MINIMAL", {
			readme: readmeOf(
				`# T\n\nA tool.\n\n## Usage\n\n\`\`\`bash\n${lines}\n\`\`\`\n`,
			),
		});
		expect(evidenceText(result)).toContain("  and 5 more");
		expect(evidenceText(result)).not.toContain("step15");
	});

	it("counts command lines only, not code in other languages under the same heading", () => {
		const result = run("REPRO-MINIMAL", {
			readme: readmeOf(
				[
					"# T",
					"",
					"A library for making charts.",
					"",
					"## Quick Start",
					"",
					"```bash",
					"npm install charts",
					"```",
					"",
					"```tsx",
					"import { Chart } from 'charts'",
					"render(<Chart />)",
					"```",
					"",
				].join("\n"),
			),
		});
		expect(result).toMatchObject({
			summary: expect.stringContaining(
				"The README has 1 set-up or run command line.",
			),
		});
		expect(evidenceText(result)).not.toContain("import { Chart }");
	});

	it("steps aside with no README, and is unavailable when it could not be read", () => {
		expect(
			run("REPRO-MINIMAL", { readme: failed({ reason: "not-found" }) }).kind,
		).toBe("notApplicable");
		expect(
			run("REPRO-MINIMAL", { readme: failed({ reason: "timeout" }) }).kind,
		).toBe("unavailable");
	});
});
