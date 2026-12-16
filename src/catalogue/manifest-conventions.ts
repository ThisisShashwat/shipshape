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
	/**
	 * The file only lists the packages a project gets from elsewhere, so a README that says the
	 * project has none (a script on the standard library) leaves nothing to declare. A file that
	 * is also how the project is built (`Cargo.toml`, `go.mod`, `pom.xml`, a `.csproj`) is not that.
	 */
	listsPackagesOnly?: true;
};

export const manifestConventions: Readonly<Record<string, ManifestConvention>> =
	{
		JavaScript: {
			ecosystem: "JavaScript",
			files: "package.json",
			exemptWith: ["HTML", "PHP"],
			listsPackagesOnly: true,
		},
		TypeScript: {
			ecosystem: "JavaScript",
			files: "package.json",
			listsPackagesOnly: true,
		},
		Python: {
			ecosystem: "Python",
			files: "requirements.txt or pyproject.toml",
			listsPackagesOnly: true,
		},
		Rust: { ecosystem: "Rust", files: "Cargo.toml" },
		Go: { ecosystem: "Go", files: "go.mod" },
		Java: { ecosystem: "Java", files: "pom.xml or build.gradle" },
		Kotlin: { ecosystem: "Java", files: "build.gradle or pom.xml" },
		Ruby: { ecosystem: "Ruby", files: "Gemfile", listsPackagesOnly: true },
		PHP: { ecosystem: "PHP", files: "composer.json", listsPackagesOnly: true },
		"C#": {
			ecosystem: "C#",
			files: ".csproj file (or Packages/manifest.json for a Unity project)",
		},
		Dart: { ecosystem: "Dart", files: "pubspec.yaml" },
		Elixir: { ecosystem: "Elixir", files: "mix.exs" },
		C: { ecosystem: "C and C++", files: "CMakeLists.txt or a Makefile" },
		"C++": { ecosystem: "C and C++", files: "CMakeLists.txt or a Makefile" },
	};

/**
 * Files that declare what C and C++ code written for Arduino and PlatformIO boards needs: the
 * Library Manager's manifest, and a PlatformIO library's or project's. They count as the file such a
 * project needs beside CMake and Make; unlike `manifestFiles` they are only counted, never read.
 */
export const embeddedDependencyFiles =
	/(^|\/)(library\.properties|library\.json|platformio\.ini)$/;

/** A JavaScript file that `manifestFiles` reads for another reason (it says what a browser extension is), not a list of dependencies. A Unity project's `Packages/manifest.json` is one, and is given to C#. */
export const notADependencyFile = /(^|\/)manifest\.json$/i;
