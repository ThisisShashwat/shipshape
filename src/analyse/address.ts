const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i;

/**
 * A web address reduced to what names the page: host without `www.`, port, path without a trailing
 * slash, and query, all in lower case. The scheme and the fragment are dropped, so `https://www.A.com/x/#top`
 * and `a.com/x` are the same page. Nothing when the text is not an address.
 */
export function addressKey(input: string): string | undefined {
	const text = input.trim();
	if (text === "") return undefined;
	try {
		const url = new URL(hasScheme.test(text) ? text : `https://${text}`);
		const host = url.hostname.toLowerCase().replace(/^www\./, "");
		if (!host.includes(".")) return undefined;
		const port = url.port ? `:${url.port}` : "";
		const path = decodeURI(url.pathname).replace(/\/+$/, "");
		return `${host}${port}${path}${url.search}`.toLowerCase();
	} catch {
		return undefined;
	}
}

/** The address is not the start of a longer host or path: what comes after it ends the link. */
function endsHere(text: string, end: number): boolean {
	const at = text[end] === "/" ? end + 1 : end;
	const next = text[at];
	if (next === undefined) return true;
	if (/[\w\-%~]/.test(next)) return false;
	return !(next === "." && /\w/.test(text[at + 1] ?? ""));
}

/** The address is not the end of a longer host: what comes before it is not part of a name. */
function startsHere(text: string, start: number): boolean {
	if (start === 0) return true;
	const before = text[start - 1] ?? "";
	if (before === "." && text.slice(Math.max(0, start - 4), start) === "www.") {
		return true;
	}
	return !/[\w.@-]/.test(before);
}

/**
 * Whether some text (a README, Markdown or HTML) mentions the page an address names, as a link or
 * as plain text, whatever the scheme, `www.`, case or trailing slash. A longer path or host does
 * not count: `a.com/app-two` is not `a.com/app`, and `docs.a.com` is not `a.com`.
 */
export function mentionsAddress(text: string, address: string): boolean {
	const key = addressKey(address);
	if (key === undefined) return false;
	const lower = text.toLowerCase();
	let from = lower.indexOf(key);
	while (from !== -1) {
		if (startsHere(lower, from) && endsHere(lower, from + key.length)) {
			return true;
		}
		from = lower.indexOf(key, from + 1);
	}
	return false;
}
