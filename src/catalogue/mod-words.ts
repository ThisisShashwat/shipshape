/**
 * Words in a README that say how to load a mod or plugin that is not on a mod host: the folder a
 * game or server reads it from, the file to drop in, a VS Code package to install from a file.
 * Matched as whole words after lower-casing and dropping punctuation. Evidence for MOD-FEE-FALLBACK,
 * shown to a person.
 */
export const modLoadWords: readonly string[] = [
	"mods folder",
	"mods directory",
	"plugins folder",
	"plugins directory",
	"resourcepacks folder",
	"datapacks folder",
	"drop the jar",
	"drag the jar",
	"copy the jar",
	"put the jar",
	"place the jar",
	"jar file",
	"install the mod",
	"install the plugin",
	"load the mod",
	"load the plugin",
	"install from vsix",
	"vsix",
	"sideload",
];

/**
 * What Modrinth says a project's `status` is, by what it means for a visitor: listed for everyone,
 * not published yet, or public in a way a person has to judge. The values are those of Modrinth's
 * API reference (checked 2026-12-12): approved, archived, rejected, draft, unlisted, processing,
 * withheld, scheduled, private and unknown.
 */
export const modrinthStatus = {
	published: ["approved"],
	notPublished: [
		"draft",
		"processing",
		"rejected",
		"withheld",
		"scheduled",
		"private",
	],
	askAPerson: ["archived", "unlisted", "unknown"],
} as const;
