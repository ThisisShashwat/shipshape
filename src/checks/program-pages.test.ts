// The page predicate of a program's rules on synthetic facts (hand-made pages, not recorded repositories).
import { describe, expect, it } from "vitest";
import { pagesRead } from "../catalogue/thresholds.ts";
import type { Facts } from "../model/facts.ts";
import type { FileText } from "../model/github.ts";
import type { Outcome } from "../model/outcome.ts";
import type { Predicate } from "../model/program.ts";
import { evaluate } from "./program.ts";
import { factsOf, failed, read, treeOf } from "./test-facts.ts";

const css: Predicate = { kind: "pagesWithout", feature: "css" };
const javascript: Predicate = { kind: "pagesWithout", feature: "javascript" };
const cssPresent: Predicate = { kind: "cssPresent" };
const faviconPresent: Predicate = { kind: "faviconPresent" };

const page = (text: string, truncated = false): FileText => ({
	ok: true,
	text,
	truncated,
});

/** Facts for a repository with these pages (path to text, or a page that could not be read). */
function withPages(
	pages: Record<string, FileText>,
	extra: Partial<Facts> = {},
): Facts {
	return factsOf({
		tree: read(treeOf(...Object.keys(pages))),
		pages: read(pages),
		...extra,
	});
}

const plain = "<!doctype html><title>Hi</title><h1>Hello</h1><p>Plain.</p>";

describe("pagesWithout css", () => {
	it("is met when no page holds CSS, and names the page", () => {
		const outcome = evaluate(css, withPages({ "index.html": page(plain) }));
		expect(outcome).toMatchObject({
			kind: "met",
			summary: "The page index.html holds no CSS.",
		});
	});

	it("is met by several plain pages, and counts them", () => {
		const outcome = evaluate(
			css,
			withPages({ "index.html": page(plain), "about.html": page(plain) }),
		);
		expect(outcome).toMatchObject({
			kind: "met",
			summary: "None of the 2 HTML pages holds CSS.",
		});
	});

	it("is not met by a style element, and says where and what", () => {
		const outcome = evaluate(
			css,
			withPages({
				"index.html": page("<style>a{}</style><p style='x:y'>a</p>"),
				"about.html": page(plain),
			}),
		);
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: "index.html holds CSS, which the program does not allow.",
		});
		expect(outcome).toMatchObject({
			evidence: expect.arrayContaining([
				expect.objectContaining({
					label: "CSS found",
					value: "index.html: 1 style element, 1 style attribute",
				}),
			]),
		});
	});

	it("is not met by a stylesheet link, and lists each page that holds CSS", () => {
		const outcome = evaluate(
			css,
			withPages({
				"index.html": page('<link rel="stylesheet" href="https://cdn/x.css">'),
				"about.html": page('<div style="margin:0">a</div>'),
				"plain.html": page(plain),
			}),
		);
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary:
				"about.html, index.html hold CSS, which the program does not allow.",
		});
	});

	it("is met by a repository that has no HTML page, and says so", () => {
		const outcome = evaluate(
			css,
			factsOf({ tree: read(treeOf("a.js")), pages: read({}) }),
		);
		expect(outcome).toMatchObject({
			kind: "met",
			summary: "The repository has no HTML page, so no page holds CSS.",
		});
	});

	it("is a warning, not a pass, for no page in a list of files the host cut", () => {
		const cutTree = { ...treeOf("a.js"), truncated: true };
		const outcome = evaluate(
			css,
			factsOf({ tree: read(cutTree), pages: read({}) }),
		);
		expect(outcome).toMatchObject({ kind: "borderline" });
		expect(outcome.summary).toContain("The host cut the list of files");
	});

	it("is a warning, not a pass, when a page is cut short and nothing was found", () => {
		const outcome = evaluate(
			css,
			withPages({ "index.html": page(plain, true) }),
		);
		expect(outcome).toMatchObject({ kind: "borderline" });
		expect(outcome.summary).toContain("1 page could not be read in full");
	});

	it("is a warning, not a pass, when a page could not be read and nothing was found", () => {
		const outcome = evaluate(
			css,
			withPages({
				"index.html": page(plain),
				"about.html": { ok: false, why: { reason: "not-found" } },
			}),
		);
		expect(outcome).toMatchObject({ kind: "borderline" });
		expect(outcome.summary).toContain("1 page could not be read in full");
	});

	it("still fails when a page that was read holds CSS and another could not be read", () => {
		const outcome = evaluate(
			css,
			withPages({
				"index.html": page("<style>a{}</style>"),
				"about.html": { ok: false, why: { reason: "timeout" } },
			}),
		);
		expect(outcome.kind).toBe("notMet");
	});

	it(`is a warning when there are more than ${pagesRead} pages and none read holds CSS`, () => {
		const names = Array.from({ length: pagesRead + 2 }, (_, i) => `p${i}.html`);
		const texts = Object.fromEntries(
			names.slice(0, pagesRead).map((name) => [name, page(plain)]),
		);
		const outcome = evaluate(
			css,
			factsOf({ tree: read(treeOf(...names)), pages: read(texts) }),
		);
		expect(outcome).toMatchObject({ kind: "borderline" });
		expect(outcome.summary).toContain(
			`2 pages beyond the first ${pagesRead} were not read`,
		);
	});

	it("is a warning when the host cut the list of files and nothing was found", () => {
		const tree = { ...treeOf("index.html"), truncated: true };
		const outcome = evaluate(
			css,
			factsOf({ tree: read(tree), pages: read({ "index.html": page(plain) }) }),
		);
		expect(outcome).toMatchObject({ kind: "borderline" });
		expect(outcome.summary).toContain("The host cut the list of files");
	});

	it("says the pages were not read when the check did not read them", () => {
		const outcome = evaluate(
			css,
			factsOf({ tree: read(treeOf("index.html")) }),
		);
		expect(outcome).toMatchObject({ kind: "borderline" });
		expect(outcome.summary).toContain(
			"Check the project again with this program chosen",
		);
	});

	it("says so when the pages could not be read at all", () => {
		const outcome: Outcome = evaluate(
			css,
			factsOf({
				tree: read(treeOf("index.html")),
				pages: failed({ reason: "rate-limited" }),
			}),
		);
		expect(outcome.kind).toBe("unavailable");
	});

	it("says so when the list of files could not be read", () => {
		const outcome = evaluate(
			css,
			factsOf({ tree: failed({ reason: "timeout" }) }),
		);
		expect(outcome.kind).toBe("unavailable");
	});
});

describe("pagesWithout javascript", () => {
	it("is met by a page with styles and no script", () => {
		const outcome = evaluate(
			javascript,
			withPages({ "index.html": page("<style>a{}</style><p>a</p>") }),
		);
		expect(outcome).toMatchObject({
			kind: "met",
			summary: "The page index.html holds no JavaScript.",
		});
	});

	it("is not met by an inline script, a handler or a javascript: link", () => {
		const outcome = evaluate(
			javascript,
			withPages({
				"index.html": page(
					'<script>go()</script><button onclick="x()">a</button><a href="javascript:y()">b</a>',
				),
			}),
		);
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: "index.html holds JavaScript, which the program does not allow.",
			evidence: expect.arrayContaining([
				expect.objectContaining({
					label: "JavaScript found",
					value:
						"index.html: 1 script element, 1 event handler attribute, 1 javascript: link",
				}),
			]),
		});
	});

	it("is met by a page whose only script is a block of data", () => {
		const outcome = evaluate(
			javascript,
			withPages({
				"index.html": page('<script type="application/ld+json">{}</script>'),
			}),
		);
		expect(outcome.kind).toBe("met");
	});
});

describe("cssPresent", () => {
	const styled = "<style>a{}</style><p>a</p>";
	const manyPages = Array.from(
		{ length: pagesRead + 2 },
		(_, i) => `p${i}.html`,
	);
	/** The first `pagesRead` of many pages are read; the first of them is `first`. */
	const manyRead = (first: string) =>
		factsOf({
			tree: read(treeOf(...manyPages)),
			pages: read(
				Object.fromEntries(
					manyPages
						.slice(0, pagesRead)
						.map((name, i) => [name, page(i === 0 ? first : plain)]),
				),
			),
		});

	it("is met by a .css file, and does not need the pages", () => {
		const outcome = evaluate(
			cssPresent,
			factsOf({ tree: read(treeOf("index.html", "css/site.css")) }),
		);
		expect(outcome).toMatchObject({
			kind: "met",
			summary: "The repository has css/site.css.",
		});
	});

	it("is met by a page with a style element and no .css file, and says where and what", () => {
		const outcome = evaluate(
			cssPresent,
			withPages({ "index.html": page(styled) }),
		);
		expect(outcome).toMatchObject({
			kind: "met",
			summary:
				"The repository has no file named *.css, but CSS of its own (a style element or a style attribute) is in index.html.",
		});
		expect(outcome).toMatchObject({
			evidence: expect.arrayContaining([
				expect.objectContaining({
					label: "CSS found",
					value: "index.html: 1 style element",
				}),
			]),
		});
	});

	it("is met by a page with only style attributes", () => {
		const outcome = evaluate(
			cssPresent,
			withPages({ "index.html": page('<p style="color:red">a</p>') }),
		);
		expect(outcome.kind).toBe("met");
	});

	it("names the pages that hold CSS when more than one does", () => {
		const outcome = evaluate(
			cssPresent,
			withPages({
				"index.html": page(styled),
				"about.html": page(styled),
				"plain.html": page(plain),
			}),
		);
		expect(outcome.summary).toContain("is in about.html, index.html.");
	});

	it("is not met by a page whose only CSS is a link to a stylesheet (a CDN's, not the maker's)", () => {
		const outcome = evaluate(
			cssPresent,
			withPages({
				"index.html": page(
					'<link rel="stylesheet" href="https://cdn.example/bootstrap.css">',
				),
			}),
		);
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary:
				"The repository has no file named *.css, and its page has no style element or style attribute.",
		});
	});

	it("is not met by plain pages, and counts them", () => {
		const outcome = evaluate(
			cssPresent,
			withPages({ "index.html": page(plain), "about.html": page(plain) }),
		);
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary:
				"The repository has no file named *.css, and none of its 2 HTML pages has a style element or a style attribute.",
		});
	});

	it("is not met by a repository with no page and no .css file, and does not need the pages", () => {
		const outcome = evaluate(
			cssPresent,
			factsOf({ tree: read(treeOf("main.py")) }),
		);
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: "The repository has no file named *.css.",
		});
	});

	it("is met by a style element in a page that was read, however many pages there are", () => {
		expect(evaluate(cssPresent, manyRead(styled)).kind).toBe("met");
	});

	it("is a warning, not a failure, when a page was not read in full and none that was read holds CSS", () => {
		const outcome = evaluate(
			cssPresent,
			withPages({ "index.html": page(plain, true) }),
		);
		expect(outcome).toMatchObject({ kind: "borderline" });
		expect(outcome.summary).toContain("1 page could not be read in full");
	});

	it(`is a warning when there are more than ${pagesRead} pages and none read holds CSS`, () => {
		const outcome = evaluate(cssPresent, manyRead(plain));
		expect(outcome).toMatchObject({ kind: "borderline" });
		expect(outcome.summary).toContain(
			`2 pages beyond the first ${pagesRead} were not read`,
		);
	});

	it("is a warning when the host cut the list of files and nothing was found", () => {
		const tree = { ...treeOf("index.html"), truncated: true };
		const outcome = evaluate(
			cssPresent,
			factsOf({ tree: read(tree), pages: read({ "index.html": page(plain) }) }),
		);
		expect(outcome).toMatchObject({ kind: "borderline" });
		expect(outcome.summary).toContain("The host cut the list of files");
	});

	it("is a warning, not a failure, for no page and no .css file in a list of files the host cut", () => {
		const cutTree = { ...treeOf("a.js"), truncated: true };
		const outcome = evaluate(cssPresent, factsOf({ tree: read(cutTree) }));
		expect(outcome).toMatchObject({ kind: "borderline" });
		expect(outcome.summary).toContain("cut the list of files");
	});

	it("says the pages were not read when the check did not read them, after the file it did not find", () => {
		const outcome = evaluate(
			cssPresent,
			factsOf({ tree: read(treeOf("index.html")) }),
		);
		expect(outcome).toMatchObject({ kind: "borderline" });
		expect(outcome.summary).toBe(
			"The repository has no file named *.css. The pages were not read in this check, so shipshape cannot say whether they hold CSS. Check the project again with this program chosen.",
		);
	});

	it("says so when the pages could not be read at all", () => {
		const outcome = evaluate(
			cssPresent,
			factsOf({
				tree: read(treeOf("index.html")),
				pages: failed({ reason: "rate-limited" }),
			}),
		);
		expect(outcome.kind).toBe("unavailable");
	});

	it("says so when the list of files could not be read", () => {
		const outcome = evaluate(
			cssPresent,
			factsOf({ tree: failed({ reason: "timeout" }) }),
		);
		expect(outcome.kind).toBe("unavailable");
	});
});

describe("faviconPresent", () => {
	const linked = '<link rel="icon" href="favicon-32.png"><p>a</p>';
	const emoji =
		'<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22><text y=%22.9em%22 font-size=%2290%22>🔥</text></svg>">';

	it("is met by a favicon file, and does not need the pages", () => {
		for (const name of ["favicon.ico", "img/icon.png", "site/logo.ico"]) {
			const outcome = evaluate(
				faviconPresent,
				factsOf({ tree: read(treeOf("index.html", name)) }),
			);
			expect(outcome.kind, name).toBe("met");
		}
	});

	it("is met by a page that links an icon, and says where and what", () => {
		const outcome = evaluate(
			faviconPresent,
			withPages({ "index.html": page(linked) }),
		);
		expect(outcome).toMatchObject({
			kind: "met",
			summary:
				'The repository has no file named favicon.* or icon.* or *.ico, but a favicon link (a link tag with rel="icon") is in index.html.',
		});
		expect(outcome).toMatchObject({
			evidence: expect.arrayContaining([
				expect.objectContaining({
					label: "Favicon links found",
					value: "index.html: 1 icon link",
				}),
			]),
		});
	});

	it("is met by an emoji icon written as a data: address, whose value holds tags", () => {
		expect(
			evaluate(faviconPresent, withPages({ "index.html": page(emoji) })).kind,
		).toBe("met");
	});

	it("is met by a link whose rel comes after an href with a > in it, and by shortcut icon", () => {
		const after = '<link href="data:image/svg+xml,<svg></svg>" rel="icon">';
		const shortcut = '<link rel="shortcut icon" href="/x.png">';
		for (const html of [after, shortcut]) {
			expect(
				evaluate(faviconPresent, withPages({ "index.html": page(html) })).kind,
			).toBe("met");
		}
	});

	it("is not met by an apple touch icon alone, a preload or a stylesheet", () => {
		const html =
			'<link rel="apple-touch-icon" href="a.png"><link rel="mask-icon" href="b.svg"><link rel="stylesheet" href="c.css"><link rel="preload" href="icon.png">';
		expect(
			evaluate(faviconPresent, withPages({ "index.html": page(html) })),
		).toMatchObject({
			kind: "notMet",
			summary:
				"The repository has no file named favicon.* or icon.* or *.ico, and its page has no favicon link.",
		});
	});

	it("is not met by plain pages, and counts them", () => {
		const outcome = evaluate(
			faviconPresent,
			withPages({ "index.html": page(plain), "about.html": page(plain) }),
		);
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary:
				"The repository has no file named favicon.* or icon.* or *.ico, and none of its 2 HTML pages has a favicon link.",
		});
	});

	it("does not count an icon in a comment", () => {
		const outcome = evaluate(
			faviconPresent,
			withPages({ "index.html": page(`<!-- ${linked} -->${plain}`) }),
		);
		expect(outcome.kind).toBe("notMet");
	});

	it("is a warning when pages were not read in full, there are more pages than read, or the pages were not read at all", () => {
		expect(
			evaluate(faviconPresent, withPages({ "index.html": page(plain, true) }))
				.kind,
		).toBe("borderline");
		const names = Array.from({ length: pagesRead + 1 }, (_, i) => `p${i}.html`);
		const texts = Object.fromEntries(
			names.slice(0, pagesRead).map((name) => [name, page(plain)]),
		);
		expect(
			evaluate(
				faviconPresent,
				factsOf({ tree: read(treeOf(...names)), pages: read(texts) }),
			).kind,
		).toBe("borderline");
		const unread = evaluate(
			faviconPresent,
			factsOf({ tree: read(treeOf("index.html")) }),
		);
		expect(unread).toMatchObject({ kind: "borderline" });
		expect(unread.summary).toBe(
			"The repository has no file named favicon.* or icon.* or *.ico. The pages were not read in this check, so shipshape cannot say whether they hold a favicon link. Check the project again with this program chosen.",
		);
	});

	it("is not met by a repository with no page and no icon file", () => {
		expect(
			evaluate(faviconPresent, factsOf({ tree: read(treeOf("main.py")) })),
		).toMatchObject({
			kind: "notMet",
			summary: "The repository has no file named favicon.* or icon.* or *.ico.",
		});
	});
});
