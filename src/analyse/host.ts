import type { HostEntry } from "../catalogue/hosts.ts";

/** Lower case, no trailing dot, no leading `www.`. A bracketed IPv6 address loses its brackets. */
export function normaliseHost(host: string): string {
	const bare = host.trim().toLowerCase().replace(/\.$/, "");
	const unbracketed = bare.replace(/^\[(.*)\]$/, "$1");
	return unbracketed.replace(/^www\./, "");
}

/** Does a host match a catalogue pattern: `example.com` exactly, `*.example.com` any subdomain. */
export function hostMatches(host: string, pattern: string): boolean {
	const normalised = normaliseHost(host);
	if (pattern.startsWith("*.")) {
		return normalised.endsWith(pattern.slice(1));
	}
	return normalised === pattern;
}

/** The first entry that matches a host and, when the entry has one, starts the path. */
export function findHostEntry(
	where: { host: string; path?: string },
	list: readonly HostEntry[],
): HostEntry | undefined {
	const path = where.path ?? "/";
	return list.find(
		(entry) =>
			hostMatches(where.host, entry.host) &&
			(entry.path === undefined || startsAtSegment(path, entry.path)),
	);
}

/** `/spaces` starts `/spaces` and `/spaces/a/b`, not `/spaces-old`. */
function startsAtSegment(path: string, prefix: string): boolean {
	return path === prefix || path.startsWith(`${prefix}/`);
}

const localSuffixes = [
	".localhost",
	".local",
	".internal",
	".lan",
	".home.arpa",
	".localdomain",
];

/** A host that only works from one computer or one network: localhost, a bare name, a private address. */
export function isNonPublicHost(host: string): boolean {
	const name = normaliseHost(host);
	if (name === "" || name === "localhost") return true;
	if (localSuffixes.some((suffix) => name.endsWith(suffix))) return true;
	const ipv4 = parseIpv4(name);
	if (ipv4) return isPrivateIpv4(ipv4);
	if (name.includes(":")) return isPrivateIpv6(name);
	return !name.includes(".");
}

function parseIpv4(text: string): number[] | undefined {
	const parts = text.split(".");
	if (parts.length !== 4) return undefined;
	const numbers = parts.map((part) =>
		/^\d{1,3}$/.test(part) ? Number(part) : -1,
	);
	return numbers.every((n) => n >= 0 && n <= 255) ? numbers : undefined;
}

/** 0/8, 127/8, 10/8, 172.16/12, 192.168/16, 169.254/16 and 100.64/10 (carrier-grade NAT). */
function isPrivateIpv4([a, b]: number[]): boolean {
	if (a === undefined || b === undefined) return false;
	return (
		a === 0 ||
		a === 127 ||
		a === 10 ||
		(a === 172 && b >= 16 && b <= 31) ||
		(a === 192 && b === 168) ||
		(a === 169 && b === 254) ||
		(a === 100 && b >= 64 && b <= 127)
	);
}

/** ::, ::1, fc00::/7 (unique local), fe80::/10 (link-local) and IPv4 addresses mapped into IPv6. */
function isPrivateIpv6(address: string): boolean {
	if (address === "::" || address === "::1") return true;
	const mapped = mappedIpv4(address);
	if (mapped) return isPrivateIpv4(mapped);
	const first = Number.parseInt(address.split(":")[0] || "0", 16);
	return (first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80;
}

/** `::ffff:7f00:1` (how the URL parser writes `::ffff:127.0.0.1`) to `[127, 0, 0, 1]`. */
function mappedIpv4(address: string): number[] | undefined {
	const match = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(address);
	if (!match) return undefined;
	const high = Number.parseInt(match[1] ?? "", 16);
	const low = Number.parseInt(match[2] ?? "", 16);
	return [high >> 8, high & 255, low >> 8, low & 255];
}
