import type { RegistryService } from "../model/registry.ts";
import type { UrlClass } from "../model/url.ts";

export type RegistryTarget = { service: RegistryService; name: string };

/**
 * What to ask a registry for, from a classified Playable URL: the package, add-on, mod or image the
 * link names, when the registry is one that has an API shipshape reads. A link to any other
 * registry or store has no target (the rules still know it by its service and ask a person).
 */
export function registryTarget(link: UrlClass): RegistryTarget | undefined {
	const { ids } = link;
	if (link.kind === "package" && ids.name !== undefined) {
		if (link.service === "npm") return { service: "npm", name: ids.name };
		if (link.service === "pypi") return { service: "pypi", name: ids.name };
		if (link.service === "crates") return { service: "crates", name: ids.name };
		return undefined;
	}
	if (link.kind !== "store") return undefined;
	if (link.service === "firefox-addons" && ids.slug !== undefined) {
		return { service: "firefox-addons", name: ids.slug };
	}
	if (link.service === "modrinth" && ids.slug !== undefined) {
		return { service: "modrinth", name: ids.slug };
	}
	if (
		link.service === "docker-hub" &&
		ids.namespace !== undefined &&
		ids.name !== undefined
	) {
		return { service: "docker-hub", name: `${ids.namespace}/${ids.name}` };
	}
	return undefined;
}
