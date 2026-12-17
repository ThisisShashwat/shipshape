// Synthetic: trees and pages made by hand, in the shapes of small sites.
import { describe, expect, it } from "vitest";
import { pagesRead } from "../catalogue/thresholds.ts";
import type { TreeFacts } from "../model/github.ts";
import { pageIconLinks, pageOwnCss, pagesToRead, pageUses } from "./pages.ts";

const treeOf = (...paths: string[]): TreeFacts => ({
	entries: paths.map((path) => ({ path, type: "blob" })),
	truncated: false,
	empty: false,
});

const whatOf = (html: string, feature: "css" | "javascript") =>
	Object.fromEntries(
		pageUses(html, feature).map((use) => [use.what, use.count]),
	);

describe("pagesToRead", () => {
	it("takes .html and .htm files, whatever the case, and nothing else", () => {
		expect(
			pagesToRead(
				treeOf("index.html", "PAGE.HTM", "app.js", "notes.txt", "a.html.bak"),
			).read,
		).toEqual(["index.html", "PAGE.HTM"]);
	});

	it("reads the pages nearest the top first, then by name", () => {
		expect(
			pagesToRead(
				treeOf(
					"blog/post.html",
					"about.html",
					"index.html",
					"blog/a/deep.html",
				),
			).read,
		).toEqual([
			"about.html",
			"index.html",
			"blog/post.html",
			"blog/a/deep.html",
		]);
	});

	it("leaves out pages under folders of other people's code", () => {
		expect(
			pagesToRead(
				treeOf("node_modules/x/index.html", "vendor/y.html", "index.html"),
			).read,
		).toEqual(["index.html"]);
	});

	it(`reads at most ${pagesRead} and says how many there are`, () => {
		const paths = Array.from(
			{ length: pagesRead + 4 },
			(_, i) => `p${String(i).padStart(2, "0")}.html`,
		);
		const pages = pagesToRead(treeOf(...paths));
		expect(pages.read).toHaveLength(pagesRead);
		expect(pages.total).toBe(pagesRead + 4);
	});

	it("does not take a folder entry or a submodule named like a page", () => {
		const tree: TreeFacts = {
			entries: [
				{ path: "docs.html", type: "tree" },
				{ path: "theme.html", type: "commit" },
			],
			truncated: false,
			empty: false,
		};
		expect(pagesToRead(tree)).toEqual({ read: [], total: 0 });
	});
});

describe("pageUses for css", () => {
	it("finds a style element", () => {
		expect(whatOf("<head><style>body{margin:0}</style></head>", "css")).toEqual(
			{
				"style element": 1,
			},
		);
	});

	it("finds a style element with attributes", () => {
		expect(whatOf('<style media="print">a{}</style>', "css")).toEqual({
			"style element": 1,
		});
	});

	it("finds a style attribute in double quotes, single quotes and after other attributes", () => {
		const html = `<p style="color:red">a</p><div class="x" id=y style='top:0'>b</div><img src="a.png" alt="" style="width:9px">`;
		expect(whatOf(html, "css")).toEqual({ "style attribute": 3 });
	});

	it("finds a link to a stylesheet whichever way round its attributes are", () => {
		const html = `<link rel="stylesheet" href="a.css"><link href="b.css" rel='stylesheet'><link href=c.css rel=stylesheet><link rel="alternate stylesheet" href="d.css">`;
		expect(whatOf(html, "css")).toEqual({ "stylesheet link": 4 });
	});

	it("does not take other links, or words that only look like the attribute", () => {
		const html = `<link rel="icon" href="f.ico"><link rel="preload" as="style" href="x"><p>Set style="red" on it</p><a href="mystyle=1">a</a><div data-style="x">b</div>`;
		expect(whatOf(html, "css")).toEqual({});
	});

	it("does not count what is inside a comment", () => {
		const html = `<!-- <style>a{}</style> <link rel="stylesheet" href="x.css"> --><p>plain</p>`;
		expect(whatOf(html, "css")).toEqual({});
	});

	it("counts each way and each occurrence", () => {
		const html = `<style>a{}</style><style>b{}</style><p style="x:y">a</p><link rel=stylesheet href=a.css>`;
		expect(whatOf(html, "css")).toEqual({
			"style element": 2,
			"style attribute": 1,
			"stylesheet link": 1,
		});
	});

	it("finds nothing in a plain page", () => {
		const html = `<!doctype html><title>Hi</title><h1>Hello</h1><script>document.title = "x"</script>`;
		expect(pageUses(html, "css")).toEqual([]);
	});
});

describe("pageOwnCss", () => {
	it("finds a style element and a style attribute, each counted", () => {
		const html = `<style>a{}</style><style>b{}</style><p style="x:y">a</p>`;
		expect(pageOwnCss(html)).toEqual([
			{ what: "style element", count: 2 },
			{ what: "style attribute", count: 1 },
		]);
	});

	it("does not count a link to a stylesheet, which is a file and not CSS the page holds", () => {
		const html = `<link rel="stylesheet" href="https://cdn.example/bootstrap.css"><link href="a.css" rel=stylesheet>`;
		expect(pageOwnCss(html)).toEqual([]);
		expect(pageUses(html, "css")).toEqual([
			{ what: "stylesheet link", count: 2 },
		]);
	});

	it("does not count what is inside a comment, or words that only look like the attribute", () => {
		const html = `<!-- <style>a{}</style> --><div data-style="x">b</div><p>Set style="red"</p>`;
		expect(pageOwnCss(html)).toEqual([]);
	});

	it("finds nothing in a plain page", () => {
		expect(pageOwnCss("<h1>Hello</h1><script>go()</script>")).toEqual([]);
	});
});

describe("pageIconLinks", () => {
	it("finds a link tag with rel icon, shortcut icon or alternate icon, each counted", () => {
		const html = `<link rel="icon" href="a.png"><link rel='shortcut icon' href="b.ico"><link href="c.png" rel=icon><link rel="alternate ICON" href="d.png">`;
		expect(pageIconLinks(html)).toEqual([{ what: "icon link", count: 4 }]);
	});

	it("finds an icon written as a data: address, even with tags and a > inside its value, before or after the rel", () => {
		const emoji = `<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22><text>🔥</text></svg>">`;
		const rearranged = `<link href="data:image/svg+xml,<svg></svg>" rel="icon">`;
		expect(pageIconLinks(emoji)).toEqual([{ what: "icon link", count: 1 }]);
		expect(pageIconLinks(rearranged)).toEqual([
			{ what: "icon link", count: 1 },
		]);
	});

	it("does not take other words that contain icon, or other links", () => {
		const html = `<link rel="apple-touch-icon" href="a.png"><link rel="mask-icon" href="b.svg"><link rel="stylesheet" href="icon.css"><link rel="preload" as="image" href="icon.png"><a rel="icon" href="x">x</a><p>rel="icon"</p>`;
		expect(pageIconLinks(html)).toEqual([]);
	});

	it("does not count what is inside a comment", () => {
		expect(
			pageIconLinks(`<!-- <link rel="icon" href="a.png"> --><p>a</p>`),
		).toEqual([]);
	});

	it("finds nothing in a plain page", () => {
		expect(pageIconLinks("<title>Hi</title><h1>Hello</h1>")).toEqual([]);
	});
});

describe("pageUses for javascript", () => {
	it("finds a script element, inline or with a source", () => {
		expect(
			whatOf(`<script>go()</script><script src="a.js"></script>`, "javascript"),
		).toEqual({ "script element": 2 });
	});

	it.each([
		'type="module"',
		'type="text/javascript"',
		'type="application/javascript"',
		'type="text/babel"',
		"type=module",
		'TYPE="Text/JavaScript"',
		'defer src="a.js"',
	])("takes a script with %s for code", (attributes) => {
		expect(whatOf(`<script ${attributes}></script>`, "javascript")).toEqual({
			"script element": 1,
		});
	});

	it.each([
		'type="application/ld+json"',
		'type="application/json"',
		'type="importmap"',
		'type="speculationrules"',
		'type="text/template"',
		'type="text/x-handlebars-template"',
	])("does not take a script with %s for code", (attributes) => {
		expect(whatOf(`<script ${attributes}>{}</script>`, "javascript")).toEqual(
			{},
		);
	});

	it("finds an event handler attribute", () => {
		const html = `<button onclick="go()">a</button><body onload='start()'><a href="#" onmouseover="x()">b</a>`;
		expect(whatOf(html, "javascript")).toEqual({
			"event handler attribute": 3,
		});
	});

	it("finds a javascript: link", () => {
		const html = `<a href="javascript:void(0)">a</a><a href=' javascript:go()'>b</a><form action="javascript:send()"></form>`;
		expect(whatOf(html, "javascript")).toEqual({ "javascript: link": 3 });
	});

	it("does not take words that only look like a handler, a link or a script", () => {
		const html = `<p>Click on="x"</p><a href="/javascript">a</a><div data-online="1">b</div><scripture>c</scripture><noscript>Turn on JavaScript</noscript>`;
		expect(whatOf(html, "javascript")).toEqual({});
	});

	it("does not count what is inside a comment", () => {
		expect(
			pageUses(
				`<!-- <script>x()</script> --><p onclick="y">a</p>`,
				"javascript",
			),
		).toEqual([{ what: "event handler attribute", count: 1 }]);
	});

	it("finds nothing in a page with styles and no script", () => {
		const html = `<style>a{}</style><p style="x:y">a</p><link rel=stylesheet href=a.css>`;
		expect(pageUses(html, "javascript")).toEqual([]);
	});
});
