/**
 * The dependency file a source language is expected to have (REPRO-DEPS). `ecosystem` is the
 * language name `manifestFiles` in roles.ts gives to the files that count. A language that is not
 * listed has no such convention, or none shipshape can see in the file list: Swift (Xcode
 * projects), Lua, GDScript, Arduino, assembly, shell scripts, and the page languages HTML and CSS.
 */
export type ManifestConvention = {
	ecosystem: string;
	/** What a person should add, in words for the fix. */
	files: string;
	/**
	 * A project that also has files of one of these source languages serves its files to a browser
	 * (a plain page, or a site whose pages are written in PHP) and needs no file.
	 */
	exemptWith?: readonly string[];
};

export const manifestConventions: Readonly<Record<string, ManifestConvention>> =
	{
		JavaScript: {
			ecosystem: "JavaScript",
			files: "package.json",
			exemptWith: ["HTML", "PHP"],
		},
		TypeScript: { ecosystem: "JavaScript", files: "package.json" },
		Python: {
			ecosystem: "Python",
			files: "requirements.txt or pyproject.toml",
		},
		Rust: { ecosystem: "Rust", files: "Cargo.toml" },
		Go: { ecosystem: "Go", files: "go.mod" },
		Java: { ecosystem: "Java", files: "pom.xml or build.gradle" },
		Kotlin: { ecosystem: "Java", files: "build.gradle or pom.xml" },
		Ruby: { ecosystem: "Ruby", files: "Gemfile" },
		PHP: { ecosystem: "PHP", files: "composer.json" },
		"C#": {
			ecosystem: "C#",
			files: ".csproj file (or Packages/manifest.json for a Unity project)",
		},
		Dart: { ecosystem: "Dart", files: "pubspec.yaml" },
		Elixir: { ecosystem: "Elixir", files: "mix.exs" },
		C: { ecosystem: "C and C++", files: "CMakeLists.txt or a Makefile" },
		"C++": { ecosystem: "C and C++", files: "CMakeLists.txt or a Makefile" },
	};

/** A JavaScript file that `manifestFiles` reads for another reason (it says what a browser extension is), not a list of dependencies. A Unity project's `Packages/manifest.json` is one, and is given to C#. */
export const notADependencyFile = /(^|\/)manifest\.json$/i;
