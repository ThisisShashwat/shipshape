import { decodedPath, parseWebUrl } from "./url.ts";

/** A link as GitHub resolves it from the README at the top of the repository: `../../releases/latest/download/App.exe` reaches the releases. */
function resolved(url: string, fullName: string): string | undefined {
	try {
		return new URL(url, `https://github.com/${fullName}/blob/HEAD/README.md`)
			.href;
	} catch {
		return undefined;
	}
}

/**
 * The name of the file that a link takes from the releases of `fullName` (`owner/repo`), in lower
 * case: `https://github.com/o/r/releases/download/v1.2/App-Setup.exe`, `https://github.com/o/r/releases/latest/download/App.dmg`
 * or the same written relative to the README (`../../releases/latest/download/App.dmg`). A file of
 * another repository's release, a release page and any other link give nothing.
 */
export function ownReleaseFile(
	url: string,
	fullName: string,
): string | undefined {
	const parsed = parseWebUrl(resolved(url, fullName) ?? "");
	if (!parsed.ok || parsed.value.host !== "github.com") return undefined;
	const [owner, repo, page, ...rest] = decodedPath(parsed.value.url)
		.split("/")
		.filter((part) => part !== "");
	if (page !== "releases") return undefined;
	if (`${owner}/${repo}`.toLowerCase() !== fullName.toLowerCase()) {
		return undefined;
	}
	const [first, second] = rest;
	const tagged = first === "download" && rest.length >= 3;
	const latest =
		first === "latest" && second === "download" && rest.length === 3;
	return tagged || latest ? rest.at(-1)?.toLowerCase() : undefined;
}
