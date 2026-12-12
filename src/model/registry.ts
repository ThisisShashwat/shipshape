/** The sites shipshape asks about the project's package, add-on, mod or image: each has an API that answers for one name. */
export const registryServices = [
	"npm",
	"pypi",
	"crates",
	"firefox-addons",
	"modrinth",
	"docker-hub",
] as const;

export type RegistryService = (typeof registryServices)[number];

/** A link in a package's metadata, with the name of the field it came from (`repository`, `Source`, `homepage`). */
export type RegistryLink = { field: string; url: string };

/**
 * What a registry said about one entry. "No such entry" is an answer (`found: false`), not a failure
 * to read: a fact that could not be read at all is an unavailable `Fact` with its reason. Only what
 * the rules use is kept, never the entry's long text.
 */
export type RegistryFacts = {
	service: RegistryService;
	/** What was asked for: a package name, an add-on or project slug, or `namespace/name` for an image. */
	name: string;
	/** The address that was asked. */
	url: string;
	status: number;
	/** The entry exists and the registry shows it to anyone (a 200). */
	found: boolean;
	/** The links the package's metadata gives: its repository, homepage and project URLs. */
	links: RegistryLink[];
	/** The commands the package declares (npm `bin`, crates.io `bin_names`), when the registry says; PyPI does not. */
	commands?: string[];
	/** The entry's own status word: a Firefox add-on's `public`, a Modrinth project's `approved`, a Docker Hub repository's `active`. */
	listing?: string;
	/** A Firefox add-on that its developer or Mozilla has disabled. */
	disabled?: boolean;
	/** A Docker Hub repository that is private. */
	private?: boolean;
	/** What a Modrinth project is (`mod`, `plugin`, `shader`). */
	projectType?: string;
};
