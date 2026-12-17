import { describe, expect, it } from "vitest";
import type { TreeEntry, TreeFacts } from "../model/github.ts";
import { manifestsToRead, treeRoles } from "./tree.ts";

/** A tree of files (`blob`), with `dir/` for folders and `sub:` for git submodules. */
function tree(...paths: string[]): TreeFacts {
	const entries: TreeEntry[] = paths.map((path) => {
		if (path.endsWith("/")) return { path: path.slice(0, -1), type: "tree" };
		if (path.startsWith("sub:")) return { path: path.slice(4), type: "commit" };
		return { path, type: "blob" };
	});
	return { entries, truncated: false, empty: false };
}

describe("treeRoles (synthetic trees)", () => {
	it.each([
		["bom", "BOM.csv"],
		["bom", "docs/bill-of-materials.md"],
		["bom", "hardware/Parts List.txt"],
		["bom", "parts.xlsx"],
		["bom", "bom/keyboard.csv"],
		["bom", "hardware/Bill of Materials/v2.md"],
		// A bill of materials named for its project, as makers name them.
		["bom", "Vortex Bill of Materials.csv"],
		["bom", "docs/MacroPad_BOM.csv"],
		["bom", "hardware/pcb-bom-v2.xlsx"],
		["bom", "Final.BOM.txt"],
		["pcb-kicad-legacy-project", "interphase.pro"],
		["pcb-kicad-project", "board/board.kicad_pro"],
		["pcb-kicad-schematic", "board.kicad_sch"],
		["pcb-kicad-board", "board.kicad_pcb"],
		["pcb-eagle-schematic", "main.sch"],
		["pcb-eagle-board", "main.brd"],
		["pcb-altium-schematic", "Sheet1.SchDoc"],
		["pcb-altium-board", "Board.PcbDoc"],
		["pcb-easyeda", "project.epro"],
		// EasyEDA Pro 2's export and project files, as real projects have them.
		["pcb-easyeda", "PCB_Macro Pad_2.epro2"],
		["pcb-easyeda", "Source files/Game controller.eprj2"],
		// EasyEDA Pro 3's project folder, as a real keyboard and a USB hub have it.
		["pcb-easyeda-project", "hardware/KB84_PCB/KB84_PCB.eprj3"],
		["pcb-easyeda-schematic", "hardware/KB84_PCB/sch/Keyboard/P01_USB.esch2"],
		["pcb-easyeda-board", "hardware/KB84_PCB/pcb/PCB1.epcb2"],
		["pcb-project", "hardware/KB84_PCB/pcb/PCB1.epcb2"],
		// EasyEDA's own export of one document, named for the document and the day, as two real projects have them.
		["pcb-easyeda-board-export", "PCB_PCB_TerraLink-Baseboard_2026-09-13.json"],
		[
			"pcb-easyeda-schematic-export",
			"hardware/schematic/easyeda/SCH_macro-pad-schematic_2024-08-08.json",
		],
		["pcb-project", "PCB_PCB_TerraLink-Baseboard_2026-09-13.json"],
		["pcb-project", "board.kicad_pcb"],
		["pcb-project", "main.brd"],
		["pcb-output", "out/board.gtl"],
		["pcb-output", "gerbers.zip"],
		["pcb-output", "fab/Gerber/top.gbr"],
		["pcb-output", "drill.drl"],
		["wiring", "docs/wiring.png"],
		["wiring", "schematic.pdf"],
		["wiring", "circuit-diagram.svg"],
		["wiring", "project.fzz"],
		["model-source", "case/case.step"],
		["model-source", "case.f3d"],
		["model-source", "case.FCStd"],
		["model-source", "case.scad"],
		["model-source", "case.blend"],
		["mesh", "case.stl"],
		["mesh", "print/lid.3mf"],
		["mesh", "model.obj"],
		["firmware", "firmware/firmware.ino"],
		["firmware", "platformio.ini"],
		["firmware", "code.py"],
		["firmware", "keymaps/default/keymap.c"],
		["firmware", "rules.mk"],
		["firmware", "config/board.keymap"],
		["firmware", "config/west.yml"],
		["firmware", "kmk/kmk_keyboard.py"],
		["main-script", "main.py"],
		["firmware-compiled", "build/firmware.uf2"],
		["firmware-compiled", "out.hex"],
		["lockfile", "package-lock.json"],
		["lockfile", "app/yarn.lock"],
		["lockfile", "Cargo.lock"],
		["lockfile", "uv.lock"],
		["dockerfile", "Dockerfile"],
		["dockerfile", "docker/Dockerfile.prod"],
		["dockerfile", "api.dockerfile"],
		["compose", "docker-compose.yml"],
		["compose", "compose.yaml"],
		["env-example", ".env.example"],
		["env-example", "backend/.env.sample"],
		["env-example", "config.example.json"],
		["env-example", "example.env"],
		["env-example", "bot/sample.env"],
		["env-example", ".env.local.example"],
		["env-example", "env.example"],
		["env-example", "env-template"],
		["env-file", ".env"],
		["license", "LICENSE"],
		["license", "LICENSE.md"],
		["license", "COPYING"],
		["license", "LICENCE.txt"],
		["license", "UNLICENSE"],
		["license", "LICENSE-MIT"],
		["license", "LICENSE-APACHE"],
		["license", "LICENSE-2.0.txt"],
		["license", "LICENSE-APACHE-2.0.md"],
		["license", "COPYING.LESSER"],
		["license", "LICENSE.MIT"],
		["license", "LICENSES/MIT.txt"],
		["license", "LICENSES/Apache-2.0.txt"],
		["notice", "NOTICE"],
		["notice", "NOTICE.md"],
		["notice", "NOTICE.txt"],
	] as const)("finds a %s in %s", (role, path) => {
		expect(treeRoles(tree(path)).roles[role]).toEqual([path]);
	});

	it.each([
		"README.md",
		"src/main.ts",
		"package.json",
		"environment.yml",
		"environment.example.ts",
		"my-example.env.txt",
		"photo.png",
		"notes/diagram-of-the-plan.txt",
		"src/bomb.ts",
		"partsbin.js",
		"license-checker.js",
		// The word has to stand alone when something comes before it, and the file has to be a table or text.
		"data/gearbom.csv",
		"my-bomb.csv",
		"docs/combo-bom-chart.png",
		"Vortex Bill of Materials.png",
		"src/bom.ts",
		// Files of an agent's build folder named like an export, and an export with no day in its name.
		"hardware/build/pcb_plan.json",
		"hardware/build/pcb_layout_report.json",
		"config/sch_rules.json",
		"PCB/PCB_SHOC.json",
		// Data files of two real EasyEDA tools: a name with `easyeda` in it says nothing of what is inside.
		"config/easyeda-compatibility.json",
		"production/easyeda_rev_g2_sync_manifest.json",
	])("gives %s no role", (path) => {
		expect(treeRoles(tree(path)).roles).toEqual({});
	});

	// A license file is a LICENSE, LICENCE, COPYING or UNLICENSE text at the top (or in a top-level
	// LICENSES folder), never a source or data file that only has a license in its name.
	it.each([
		"src/analyse/license.ts",
		"license.ts",
		"license.py",
		"license.js",
		"license.json",
		"license-utils.ts",
		"license_check.py",
		"licenses.json",
		"lib/licenses.json",
		"src/licence.go",
		"docs/LICENSE",
		"packages/app/LICENSE-MIT",
		"LICENSES/helper.py",
		"src/notice.tsx",
		"notice.py",
		"docs/NOTICE",
	])("%s is not a license or notice file", (path) => {
		const { roles } = treeRoles(tree(path));
		expect(roles.license).toBeUndefined();
		expect(roles.notice).toBeUndefined();
	});

	it("counts source files by language and ignores other people's folders", () => {
		const roles = treeRoles(
			tree(
				"src/a.ts",
				"src/b.tsx",
				"src/c.js",
				"main.py",
				"node_modules/x/index.js",
				"vendor/lib/y.go",
				".venv/lib/z.py",
				"style.css",
				"Makefile",
			),
		);
		expect(roles.sourceFiles).toEqual({
			TypeScript: 2,
			JavaScript: 1,
			Python: 1,
			CSS: 1,
		});
		expect(roles.fileCount).toBe(6);
		expect(roles.roles["main-script"]).toEqual(["main.py"]);
	});

	it.each([
		"tests/fixtures/corpus/bom.go.txt",
		"fixtures/case/bom.csv",
		"src/__fixtures__/board.kicad_pcb",
		"internal/parser/testdata/part.go",
		"test_data/sample.py",
		"test-data/sample.py",
	])("does not count %s, which is test data and not the project", (path) => {
		const { roles, fileCount, sourceFiles } = treeRoles(tree("main.py", path));
		expect(sourceFiles).toEqual({ Python: 1 });
		expect(fileCount).toBe(1);
		expect(roles.bom).toBeUndefined();
		expect(roles["pcb-project"]).toBeUndefined();
	});

	it.each([
		"vendor-src/upstream/app/models/user.rb",
		"vendored/lib/y.go",
		"third_party/zlib/zlib.c",
		"third-party/lib/a.go",
		"thirdparty/lib/a.go",
		"bower_components/jquery/jquery.js",
		"ios/Pods/AFNetworking/a.m",
		"env/lib/python3.12/site-packages/x/y.py",
	])("does not count %s, which is other people's code", (path) => {
		const roles = treeRoles(tree("main.py", path));
		expect(roles.sourceFiles).toEqual({ Python: 1 });
		expect(roles.fileCount).toBe(1);
	});

	it.each(["Formula/ani-cli.rb", "HomebrewFormula/tool.rb", "Casks/tool.rb"])(
		"does not count %s, which is Homebrew's recipe for installing the project",
		(path) => {
			const roles = treeRoles(tree("tool.sh", path));
			expect(roles.sourceFiles).not.toHaveProperty("Ruby");
			expect(roles.fileCount).toBe(1);
		},
	);

	// The Windows wrappers of Gradle and Maven were in 37 of 1,604 saved repositories and are written by the tool.
	it.each(["gradlew.bat", "app/gradlew.bat", "MVNW.CMD", "mvnw.cmd"])(
		"does not count %s, which the build tool writes into the project, as a source file",
		(path) => {
			const roles = treeRoles(tree("Main.java", path));
			expect(roles.sourceFiles).toEqual({ Java: 1 });
		},
	);

	it("counts the project's own batch and PowerShell scripts beside a wrapper", () => {
		const roles = treeRoles(tree("gradlew.bat", "build.bat", "tools/pack.ps1"));
		expect(roles.sourceFiles).toEqual({ Batch: 1, PowerShell: 1 });
	});

	it("still counts a folder only named like a vendor's, and the project's own code beside it", () => {
		const roles = treeRoles(
			tree("vendors/a.go", "src/vendor_info.go", "docs/third_party_notes.md"),
		);
		expect(roles.sourceFiles).toEqual({ Go: 2 });
	});

	it("lists manifests with their language", () => {
		const roles = treeRoles(
			tree(
				"package.json",
				"api/requirements.txt",
				"api/pyproject.toml",
				"Cargo.toml",
				"go.mod",
				"pom.xml",
				"Gemfile",
				"App.csproj",
				"pubspec.yaml",
				"CMakeLists.txt",
			),
		);
		expect(roles.manifests.map((m) => `${m.language}:${m.path}`)).toEqual([
			"JavaScript:package.json",
			"Python:api/requirements.txt",
			"Python:api/pyproject.toml",
			"Rust:Cargo.toml",
			"Go:go.mod",
			"Java:pom.xml",
			"Ruby:Gemfile",
			"C#:App.csproj",
			"Dart:pubspec.yaml",
			"C and C++:CMakeLists.txt",
		]);
	});

	it("lists the manifests of Haskell, Scala and Clojure", () => {
		const roles = treeRoles(
			tree(
				"foo.cabal",
				"package.yaml",
				"build.sbt",
				"deps.edn",
				"app/project.clj",
				"shadow-cljs.edn",
			),
		);
		expect(roles.manifests.map((m) => `${m.language}:${m.path}`)).toEqual([
			"Haskell:foo.cabal",
			"Haskell:package.yaml",
			"Scala:build.sbt",
			"Clojure:deps.edn",
			"Clojure:app/project.clj",
			"Clojure:shadow-cljs.edn",
		]);
	});

	it("counts the source files of the functional and newer languages", () => {
		const roles = treeRoles(
			tree(
				"src/Main.hs",
				"src/Lib.lhs",
				"src/App.scala",
				"src/core.clj",
				"src/ui.cljs",
				"bin/main.ml",
				"src/a.nim",
				"src/main.zig",
				"src/run.jl",
				"analysis.R",
				"src/Main.elm",
				"src/a.cr",
				"src/a.gleam",
				"tools/x.pl",
				"src/a.rkt",
				"src/a.erl",
			),
		);
		expect(roles.sourceFiles).toEqual({
			Haskell: 2,
			Scala: 1,
			Clojure: 2,
			OCaml: 1,
			Nim: 1,
			Zig: 1,
			Julia: 1,
			R: 1,
			Elm: 1,
			Crystal: 1,
			Gleam: 1,
			Perl: 1,
			Racket: 1,
			Erlang: 1,
		});
	});

	it("lists git submodules and does not count them or folders as files", () => {
		const roles = treeRoles(tree("sub:lib/kicad-libs", "src/", "src/a.ts"));
		expect(roles.submodules).toEqual(["lib/kicad-libs"]);
		expect(roles.fileCount).toBe(1);
	});

	it("handles an empty tree", () => {
		expect(treeRoles({ entries: [], truncated: false, empty: true })).toEqual({
			roles: {},
			manifests: [],
			sourceFiles: {},
			submodules: [],
			fileCount: 0,
		});
	});

	it("keeps every PCB file of a KiCad project under pcb-project", () => {
		const roles = treeRoles(
			tree("a.kicad_pro", "a.kicad_sch", "a.kicad_pcb", "b/a2.kicad_pcb"),
		);
		expect(roles.roles["pcb-project"]).toEqual([
			"a.kicad_pro",
			"a.kicad_sch",
			"a.kicad_pcb",
			"b/a2.kicad_pcb",
		]);
	});
});

describe("manifestsToRead", () => {
	it("takes the manifests nearest the top first, up to a limit", () => {
		const roles = treeRoles(
			tree(
				"packages/a/package.json",
				"package.json",
				"apps/web/package.json",
				"requirements.txt",
				"packages/b/package.json",
			),
		);
		expect(manifestsToRead(roles, 3)).toEqual([
			"package.json",
			"requirements.txt",
			"packages/a/package.json",
		]);
		expect(manifestsToRead(roles)).toHaveLength(5);
	});

	it("reads nothing when there is no manifest", () => {
		expect(manifestsToRead(treeRoles(tree("index.html")))).toEqual([]);
	});
});
