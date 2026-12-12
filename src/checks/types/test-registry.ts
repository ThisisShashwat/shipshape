// Test helpers (synthetic): the registry fact of a hand-made check.
import type { Why } from "../../model/fact.ts";
import type { Facts } from "../../model/facts.ts";
import type { FileTexts } from "../../model/github.ts";
import type { RegistryFacts } from "../../model/registry.ts";
import { failed, read } from "../test-facts.ts";

/** A registry that found the entry, with the given details. */
export function registryOf(
	more: Partial<RegistryFacts> = {},
): Pick<Facts, "registry"> {
	return {
		registry: read({
			service: "npm",
			name: "tool",
			url: "https://registry.npmjs.org/tool/latest",
			status: 200,
			found: true,
			links: [],
			...more,
		}),
	};
}

/** A registry that answered "not there" (a 404). */
export const registryMissing = (
	more: Partial<RegistryFacts> = {},
): Pick<Facts, "registry"> =>
	registryOf({ found: false, status: 404, links: [], ...more });

/** A registry that could not be read. */
export const registryUnread = (why: Why): Pick<Facts, "registry"> => ({
	registry: failed(why),
});

/** The manifests the gatherer read, from path and text. */
export function filesOf(files: Record<string, string>): Pick<Facts, "files"> {
	const texts: FileTexts = Object.fromEntries(
		Object.entries(files).map(([path, text]) => [
			path,
			{ ok: true as const, text, truncated: false },
		]),
	);
	return { files: read(texts) };
}
