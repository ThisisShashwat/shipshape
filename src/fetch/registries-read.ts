import type { RegistryFacts, RegistryLink } from "../model/registry.ts";

/**
 * Tolerant readers, like those of the GitHub client: a registry's answer holds far more than the
 * rules use, so each reader keeps the few fields a rule needs and falls back to nothing for one that
 * is missing or odd. A reader returns nothing when the answer is not the kind of object it expected.
 */

type Json = Record<string, unknown>;

/** What a reader finds: the fields of `RegistryFacts` that depend on the registry's answer. */
export type RegistryDetails = Pick<
	RegistryFacts,
	"links" | "commands" | "listing" | "disabled" | "private" | "projectType"
>;

function asObject(value: unknown): Json | undefined {
	return typeof value === "object" && value !== null && !Array.isArray(value)
		? (value as Json)
		: undefined;
}

const asText = (value: unknown): string | undefined =>
	typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;

const link = (field: string, url: unknown): RegistryLink[] => {
	const text = asText(url);
	return text === undefined ? [] : [{ field, url: text }];
};

/** npm writes `repository` as an object with a `url` or as a plain string. */
function npmRepository(value: unknown): RegistryLink[] {
	return link("repository", asObject(value)?.url ?? value);
}

/** The commands of an npm `bin`: the keys of an object, or the package's own name for a plain string. */
function npmCommands(bin: unknown, name: string): string[] {
	if (typeof bin === "string") {
		return bin.trim() === "" ? [] : [name.slice(name.lastIndexOf("/") + 1)];
	}
	return Object.keys(asObject(bin) ?? {});
}

/** `GET registry.npmjs.org/<name>/latest`. */
export function readNpm(json: unknown): RegistryDetails | undefined {
	const version = asObject(json);
	const name = asText(version?.name);
	if (!version || name === undefined) return undefined;
	return {
		links: [
			...npmRepository(version.repository),
			...link("homepage", version.homepage),
		],
		commands: npmCommands(version.bin, name),
	};
}

/** `GET pypi.org/pypi/<name>/json`. PyPI's JSON does not list a package's commands. */
export function readPypi(json: unknown): RegistryDetails | undefined {
	const info = asObject(asObject(json)?.info);
	if (!info || asText(info.name) === undefined) return undefined;
	const projectUrls = Object.entries(asObject(info.project_urls) ?? {});
	return {
		links: [
			...link("home_page", info.home_page),
			...projectUrls.flatMap(([field, url]) => link(field, url)),
		],
	};
}

const textList = (value: unknown): string[] | undefined =>
	Array.isArray(value)
		? value.filter((item): item is string => typeof item === "string")
		: undefined;

/**
 * `GET crates.io/api/v1/crates/<name>`. The commands are the newest version's `bin_names`; an answer
 * without a version list says nothing about commands.
 */
export function readCrate(json: unknown): RegistryDetails | undefined {
	const answer = asObject(json);
	const crate = asObject(answer?.crate);
	if (!crate || asText(crate.name) === undefined) return undefined;
	const versions = Array.isArray(answer?.versions)
		? answer.versions.map(asObject)
		: [];
	const newest = asText(crate.newest_version) ?? asText(crate.max_version);
	const version =
		versions.find((candidate) => candidate?.num === newest) ?? versions[0];
	const commands = textList(version?.bin_names);
	return {
		links: [
			...link("repository", crate.repository),
			...link("homepage", crate.homepage),
		],
		...(commands === undefined ? {} : { commands }),
	};
}

/** `GET addons.mozilla.org/api/v5/addons/addon/<slug>/`. */
export function readFirefoxAddon(json: unknown): RegistryDetails | undefined {
	const addon = asObject(json);
	const status = asText(addon?.status);
	if (!addon || status === undefined) return undefined;
	return { links: [], listing: status, disabled: addon.is_disabled === true };
}

/** `GET api.modrinth.com/v2/project/<slug>`. */
export function readModrinth(json: unknown): RegistryDetails | undefined {
	const project = asObject(json);
	const status = asText(project?.status);
	if (!project || status === undefined) return undefined;
	const projectType = asText(project.project_type);
	return {
		links: link("source_url", project.source_url),
		listing: status,
		...(projectType === undefined ? {} : { projectType }),
	};
}

/** `GET hub.docker.com/v2/namespaces/<namespace>/repositories/<name>`. */
export function readDockerHub(json: unknown): RegistryDetails | undefined {
	const repository = asObject(json);
	if (!repository || asText(repository.name) === undefined) return undefined;
	const listing = asText(repository.status_description);
	return {
		links: [],
		private: repository.is_private === true,
		...(listing === undefined ? {} : { listing }),
	};
}
