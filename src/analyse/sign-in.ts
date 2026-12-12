import { signInHosts } from "../catalogue/hosts.ts";
import { findHostEntry } from "./host.ts";
import { decodedPath } from "./url.ts";

const signInPath = /(?:^|[/_-])(?:log-?in|sign-?in)(?:$|[/_.-])/i;

/**
 * What a sign-in wall looks like in the address a link ended on, if it does: a known sign-in host,
 * or a `login` or `signin` segment in the path.
 */
export function signInSign(address: string): string | undefined {
	let url: URL;
	try {
		url = new URL(address);
	} catch {
		return undefined;
	}
	const host = url.hostname;
	const path = decodedPath(url);
	const entry = findHostEntry({ host, path }, signInHosts);
	if (entry) return `${entry.label} (${host})`;
	return signInPath.test(path) ? `a sign-in page (${host}${path})` : undefined;
}
