import { describe, expect, it } from "vitest";
import type { HostEntry } from "../catalogue/hosts.ts";
import {
	findHostEntry,
	hostMatches,
	isNonPublicHost,
	normaliseHost,
} from "./host.ts";

describe("normaliseHost", () => {
	it.each([
		["Example.COM", "example.com"],
		["www.example.com", "example.com"],
		["example.com.", "example.com"],
		["WWW.Example.Com.", "example.com"],
		["[::1]", "::1"],
		["  example.com ", "example.com"],
		["www.www.example.com", "www.example.com"],
	])("%s becomes %s", (input, expected) => {
		expect(normaliseHost(input)).toBe(expected);
	});
});

describe("hostMatches", () => {
	it.each([
		["render.com", "render.com", true],
		["www.render.com", "render.com", true],
		["blog.render.com", "render.com", false],
		["myapp.onrender.com", "*.onrender.com", true],
		["a.b.onrender.com", "*.onrender.com", true],
		["onrender.com", "*.onrender.com", false],
		["notonrender.com", "*.onrender.com", false],
		["onrender.com.evil.example", "*.onrender.com", false],
		["MYAPP.OnRender.com", "*.onrender.com", true],
		["x.github.io", "*.github.io", true],
		["github.io", "github.io", true],
	])("%s against %s is %s", (host, pattern, expected) => {
		expect(hostMatches(host, pattern)).toBe(expected);
	});
});

describe("findHostEntry", () => {
	const list: HostEntry[] = [
		{
			host: "huggingface.co",
			path: "/spaces",
			label: "Spaces",
			origin: "shipshape",
		},
		{ host: "*.example.org", label: "Example", origin: "guidelines" },
	];

	it("finds an entry by host", () => {
		expect(findHostEntry({ host: "a.example.org" }, list)?.label).toBe(
			"Example",
		);
	});

	it("needs the path to start with the entry's path, at a segment boundary", () => {
		expect(
			findHostEntry({ host: "huggingface.co", path: "/spaces/a/b" }, list)
				?.label,
		).toBe("Spaces");
		expect(
			findHostEntry({ host: "huggingface.co", path: "/spaces" }, list)?.label,
		).toBe("Spaces");
		expect(
			findHostEntry({ host: "huggingface.co", path: "/spaces-old" }, list),
		).toBeUndefined();
		expect(
			findHostEntry({ host: "huggingface.co", path: "/models/x" }, list),
		).toBeUndefined();
		expect(findHostEntry({ host: "huggingface.co" }, list)).toBeUndefined();
	});

	it("returns nothing for an unlisted host", () => {
		expect(findHostEntry({ host: "example.com" }, list)).toBeUndefined();
	});
});

describe("isNonPublicHost", () => {
	it.each([
		"localhost",
		"LOCALHOST",
		"app.localhost",
		"printer.local",
		"db.internal",
		"nas.lan",
		"router.home.arpa",
		"machine.localdomain",
		"myserver",
		"",
		"127.0.0.1",
		"127.255.255.254",
		"10.0.0.5",
		"10.255.255.255",
		"172.16.0.1",
		"172.31.255.255",
		"192.168.1.1",
		"169.254.10.10",
		"100.64.0.1",
		"100.127.255.255",
		"0.0.0.0",
		"[::1]",
		"::1",
		"::",
		"fd12:3456:789a::1",
		"fc00::1",
		"fe80::1",
		"febf::1",
		"::ffff:7f00:1",
		"::ffff:a00:1",
		"::ffff:c0a8:101",
	])("%s is not public", (host) => {
		expect(isNonPublicHost(host)).toBe(true);
	});

	it.each([
		"example.com",
		"www.example.com",
		"my-app.vercel.app",
		"localhost.example.com",
		"notlocal.com",
		"8.8.8.8",
		"1.1.1.1",
		"172.15.0.1",
		"172.32.0.1",
		"192.169.0.1",
		"100.63.255.255",
		"100.128.0.1",
		"169.253.0.1",
		"11.0.0.1",
		"126.0.0.1",
		"2606:4700:4700::1111",
		"fe00::1",
		"fec0::1",
		"::ffff:808:808",
		"xn--bcher-kva.example",
	])("%s is public", (host) => {
		expect(isNonPublicHost(host)).toBe(false);
	});
});
