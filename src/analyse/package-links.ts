import type { CodeRepo } from "../model/code-url.ts";
import { parseCodeUrl } from "./url.ts";

const shorthandHosts: Record<string, string> = {
	github: "github.com",
	gitlab: "gitlab.com",
	bitbucket: "bitbucket.org",
};

/**
 * A repository as package metadata writes it, as an address `parseCodeUrl` can read: npm's
 * `github:owner/repo` and bare `owner/repo`, `git+https://`, `git://` and `ssh://` addresses, and
 * the `git@github.com:owner/repo.git` form.
 */
function toAddress(text: string): string {
	const bare = text.trim().replace(/^git\+/, "");
	const shorthand = /^(github|gitlab|bitbucket):(\S+\/\S+)$/.exec(bare);
	const shorthandHost = shorthand?.[1] && shorthandHosts[shorthand[1]];
	if (shorthand?.[2] && shorthandHost) {
		return `https://${shorthandHost}/${shorthand[2]}`;
	}
	const scp = /^git@([^:\s]+):(\S+)$/.exec(bare);
	if (scp) return `https://${scp[1]}/${scp[2]}`;
	if (/^(git|ssh):\/\//.test(bare)) {
		return bare.replace(/^(git|ssh):\/\/(git@)?/, "https://");
	}
	if (/^[\w.-]+\/[\w.-]+$/.test(bare)) return `https://github.com/${bare}`;
	return bare;
}

type Named = { host: string; owner: string; name: string };

/**
 * The repository a package link names. A GitHub Pages address (`owner.github.io/repo`) names the
 * repository that publishes it, which is how many packages link their project.
 */
export function repositoryOf(text: string): Named | undefined {
	const address = toAddress(text);
	const parsed = parseCodeUrl(address);
	if (parsed.ok) {
		const { host, owner, name } = parsed.value;
		return { host, owner, name };
	}
	if (parsed.problem !== "pages-site") return undefined;
	try {
		const url = new URL(address);
		const owner = url.hostname.replace(/\.github\.io$/i, "");
		const name = url.pathname.split("/").filter(Boolean)[0];
		return name === undefined || owner === url.hostname
			? undefined
			: { host: "github.com", owner, name };
	} catch {
		return undefined;
	}
}

/** The link names the Code URL's repository (case ignored). A `.git` ending, a `#readme`, a folder of a monorepo and the `git+` forms all count. */
export function isSameRepository(text: string, code: CodeRepo): boolean {
	const found = repositoryOf(text);
	return (
		found !== undefined &&
		found.host === code.host &&
		found.owner.toLowerCase() === code.owner.toLowerCase() &&
		found.name.toLowerCase() === code.name.toLowerCase()
	);
}

/** A Chrome (and Edge) extension id: 32 letters from a to p. */
export const isChromeExtensionId = (text: string | undefined): boolean =>
	text !== undefined && /^[a-p]{32}$/.test(text);
