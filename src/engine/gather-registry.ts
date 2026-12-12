import { registryTarget } from "../analyse/registry-target.ts";
import { getRegistry } from "../fetch/registries.ts";
import type { Fact } from "../model/fact.ts";
import type { RegistryFacts } from "../model/registry.ts";
import type { Submission } from "../model/submission.ts";
import type { UrlClass } from "../model/url.ts";
import { at, type Reader, readElsewhere } from "./reader.ts";
import { unavailable } from "./unavailable.ts";

/**
 * Ask the registry of the Playable URL's package, add-on, mod or image about it. A link to anything
 * else (a release, a repository, a registry shipshape has no reader for) is not asked, and the fact
 * says so; the rules that read it look at the link first, so this is only a reason for the record.
 * Not a GitHub read: no rate limit stops it, and it counts against none.
 */
export function readRegistry(
	reader: Reader,
	submission: Submission,
	link: UrlClass,
): Promise<Fact<RegistryFacts>> {
	const here = at("Registry", submission.playableUrl);
	const target = registryTarget(link);
	if (target === undefined) {
		return Promise.resolve(
			unavailable(
				{
					reason: "invalid-link",
					detail:
						"the Playable URL is not a link to a package, add-on, mod or image on a registry that shipshape looks up",
				},
				here,
				reader.now,
			),
		);
	}
	return readElsewhere(reader, () =>
		getRegistry(reader.transport, target.service, target.name, {
			now: reader.now,
		}),
	);
}
