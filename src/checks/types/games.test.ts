// Synthetic: the facts of each case are made by hand, the itch.io pages in the shape of the markup
// the page reader finds (see src/analyse/page.test.ts).
import { describe, expect, it } from "vitest";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import type { ItchFacts } from "../../model/playable.ts";
import type { ProjectType } from "../../model/project-type.ts";
import { pageOf, runCheck } from "../playable-facts.ts";
import { failed, read, readmeOf } from "../test-facts.ts";
import { gameChecks } from "./games.ts";
import { noReleases, release } from "./test-releases.ts";

const run = (
	id: string,
	playableUrl: string,
	more: Partial<Facts> = {},
	types: ProjectType[] = ["game-download"],
): Outcome => runCheck(gameChecks, id, playableUrl, types, more);

const value = (outcome: Outcome, label: string) =>
	"evidence" in outcome
		? outcome.evidence.find((item) => item.label === label)?.value
		: undefined;

const releasesPage = "https://github.com/o/r/releases";
const itchUrl = "https://someone.itch.io/a-game";
const itchPage = (
	itch: Omit<ItchFacts, "description"> & { description?: string },
) => ({
	page: read(pageOf({ url: itchUrl, itch: { description: "", ...itch } })),
});

describe("GAME-DL-BUILD", () => {
	const build = (url: string, more: Partial<Facts>) =>
		run("GAME-DL-BUILD", url, more);

	it("steps aside when there is no web link", () => {
		expect(build("", release(["a.exe"])).kind).toBe("notApplicable");
	});

	it.each([
		["a Windows .exe", ["game.exe"], "Windows"],
		["a macOS .dmg", ["game.dmg"], "macOS"],
		["a Linux .AppImage", ["game.AppImage"], "Linux"],
		["a zip that names its system", ["game-win64.zip"], "Windows"],
	])("is met for %s in the release", (_name, files, platform) => {
		expect(
			build(releasesPage, release(...files.map((name): [string] => [name]))),
		).toMatchObject({
			kind: "met",
			summary: expect.stringContaining(platform),
		});
	});

	it("is borderline for a built zip that does not say which system it is for", () => {
		expect(build(releasesPage, release(["game.zip"]))).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("nothing says which system"),
		});
	});

	it("is not met when the release holds only source, nothing, or no release exists", () => {
		for (const more of [release(["game-source.zip"]), release(), noReleases]) {
			expect(build(releasesPage, more)).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("only source code"),
			});
		}
	});

	it("is met for an itch.io page that offers downloads, without reading any release", () => {
		const outcome = build(itchUrl, {
			...itchPage({ browserPlay: false, platforms: ["windows", "linux"] }),
			releases: failed({ reason: "rate-limited" }),
		});
		expect(outcome).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("windows, linux"),
		});
	});

	it("falls back to the repository's release when the itch.io page lists no download", () => {
		const outcome = build(itchUrl, {
			...itchPage({ browserPlay: true, platforms: [] }),
			...release(["game.exe"]),
		});
		expect(outcome.kind).toBe("met");
		const none = build(itchUrl, {
			...itchPage({ browserPlay: true, platforms: [] }),
			...noReleases,
		});
		expect(none.kind).toBe("notMet");
		expect(value(none, "The itch.io page")).toBe("no downloads listed");
	});

	describe("a game that plays in the browser and lists no download", () => {
		const both: ProjectType[] = ["game-download", "game-web"];
		const browserOnly = {
			...itchPage({ browserPlay: true, platforms: [] }),
			...noReleases,
		};

		it("steps aside when it reads as a web game too and the types were detected", () => {
			expect(run("GAME-DL-BUILD", itchUrl, browserOnly, both)).toMatchObject({
				kind: "notApplicable",
				summary: expect.stringContaining("browser version"),
			});
		});

		it("is still judged on its build when the person chose the types", () => {
			const chosen = {
				...browserOnly,
				types: {
					detected: both,
					chosen: both,
					overridden: true,
					signals: [],
					confidence: "high" as const,
				},
			};
			expect(run("GAME-DL-BUILD", itchUrl, chosen, both).kind).toBe("notMet");
		});

		it("is still judged on its build when it reads only as a downloadable game", () => {
			expect(
				run("GAME-DL-BUILD", itchUrl, browserOnly, ["game-download"]).kind,
			).toBe("notMet");
		});

		it("is met, not stepped aside, when a release holds a build as well", () => {
			expect(
				run(
					"GAME-DL-BUILD",
					itchUrl,
					{
						...itchPage({ browserPlay: true, platforms: [] }),
						...release(["game.exe"]),
					},
					both,
				).kind,
			).toBe("met");
		});

		it("does not step aside when the page shows no browser version", () => {
			expect(
				run(
					"GAME-DL-BUILD",
					itchUrl,
					{ ...itchPage({ browserPlay: false, platforms: [] }), ...noReleases },
					both,
				).kind,
			).toBe("notMet");
		});
	});

	it("needs a person, not a failure, when the itch.io page cannot be read and nothing else shows a build", () => {
		const outcome = build(itchUrl, {
			page: failed({ reason: "browser-cors" }),
			...noReleases,
		});
		expect(outcome).toMatchObject({
			kind: "unavailable",
			why: { reason: "browser-cors" },
		});
	});

	it("needs a person when the releases could not be read", () => {
		expect(
			build(releasesPage, { releases: failed({ reason: "timeout" }) }).kind,
		).toBe("unavailable");
	});
});

describe("GAME-WEB-HOST", () => {
	const host = (url: string, more: Partial<Facts> = {}) =>
		run("GAME-WEB-HOST", url, more, ["game-web"]);

	it("is met for a host nothing rules out, and says the host rules judge the host", () => {
		expect(host("https://someone.github.io/game/")).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("HOST-WEB-DISALLOWED"),
		});
	});

	it("is not met on a host the guidelines do not allow", () => {
		expect(host("https://my-game.streamlit.app/")).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("do not allow"),
		});
		expect(host("https://abc123.ngrok.io/")).toMatchObject({ kind: "notMet" });
	});

	it("is not met for a link that does not open a game in the browser", () => {
		for (const url of [releasesPage, "https://github.com/o/r"]) {
			expect(host(url).kind, url).toBe("notMet");
		}
	});

	it("is met for an itch.io page with a browser version", () => {
		expect(
			host(itchUrl, itchPage({ browserPlay: true, platforms: ["windows"] })),
		).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("browser version"),
		});
	});

	it("is not met for an itch.io page with only downloads", () => {
		const outcome = host(
			itchUrl,
			itchPage({ browserPlay: false, platforms: ["windows"] }),
		);
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("only downloads"),
		});
		expect(value(outcome, "The itch.io page")).toContain(
			"downloads for windows",
		);
	});

	it("needs a person for an itch.io page this environment cannot read, as in a browser", () => {
		expect(
			host(itchUrl, { page: failed({ reason: "browser-cors" }) }),
		).toMatchObject({
			kind: "unavailable",
			why: { reason: "browser-cors" },
		});
	});

	it("needs a person, and says why, for an itch.io page that turned the program away", () => {
		const outcome = host(itchUrl, {
			page: failed({ reason: "rate-limited", service: "itch.io" }),
		});
		expect(outcome).toMatchObject({
			kind: "unavailable",
			why: { reason: "rate-limited", service: "itch.io" },
			summary:
				"The itch.io page could not be read: itch.io's request limit is used up.",
		});
	});

	it("is borderline when an itch.io link ends on a page that is not a game page", () => {
		expect(
			host(itchUrl, { page: read(pageOf({ url: "https://itch.io/login" })) })
				.kind,
		).toBe("borderline");
	});

	it("steps aside when there is no web link", () => {
		expect(host("").kind).toBe("notApplicable");
	});
});

describe("GAME-HOWTO", () => {
	const howto = (more: Partial<Facts>) =>
		run("GAME-HOWTO", "https://someone.github.io/game/", more, ["game-web"]);
	const nothing = pageOf({ text: "A game." });

	it("is met when the README has a controls section", () => {
		const outcome = howto({
			readme: readmeOf("# Game\n\nA game.\n\n## How to play\n\nPress start.\n"),
			page: read(nothing),
		});
		expect(outcome.kind).toBe("met");
		expect(value(outcome, "README")).toContain("a heading: How to play");
	});

	describe("a README that is not in English", () => {
		// Hand-made Spanish prose (more than 100 words), with the how-to-play section in Spanish.
		const spanish = `# Juego\n\nUn juego de plataformas en el que cada nivel cambia las reglas de la gravedad. Lo hemos hecho durante dos semanas con un equipo pequeño y con mucho cariño. La historia sigue a una criatura que busca su camino de vuelta por cuevas oscuras y bosques llenos de luz. Cada nivel tiene secretos escondidos que solamente descubren los jugadores más curiosos. El proyecto está escrito con un motor libre y todo el arte es original, dibujado por una amiga del equipo. Puedes probar la versión web desde el enlace de arriba o bajar la versión para el móvil desde la página del juego. Agradecemos a todas las personas que probaron la versión beta y nos enviaron sugerencias para mejorar el ritmo, el sonido y la dificultad general del juego, que ahora es mucho más justa.\n\n## Cómo se juega\n\nSe mueve con las flechas y se salta con la barra espaciadora.\n`;

		it("is for a person to read, not failed, when nothing it knows says how to play", () => {
			const outcome = howto({ readme: readmeOf(spanish), page: read(nothing) });
			expect(outcome).toMatchObject({
				kind: "unavailable",
				why: { reason: "unreadable-format" },
				summary: expect.stringContaining("does not look like it is in English"),
			});
			expect(value(outcome, "The rule looked for")).toBe(
				"a 'How to play' or controls section",
			);
		});

		it("is still met when the page, or the README's keys, say it in words the rule knows", () => {
			const outcome = howto({
				readme: readmeOf(spanish),
				page: read(pageOf({ text: "Controls: press space to jump." })),
			});
			expect(outcome.kind).toBe("met");
		});

		it("an English README with nothing is still not met", () => {
			const english = "# Game\n\nA small game about a lighthouse keeper.\n";
			expect(
				howto({ readme: readmeOf(english), page: read(nothing) }).kind,
			).toBe("notMet");
		});
	});

	it("is met when the README names the keys, without a heading", () => {
		const outcome = howto({
			readme: readmeOf("# Game\n\nMove with WASD or the arrow keys.\n"),
			page: read(nothing),
		});
		expect(outcome.kind).toBe("met");
		expect(value(outcome, "README")).toContain("wasd");
	});

	it("is met when only the game's page says how to play", () => {
		const outcome = howto({
			readme: readmeOf("# Game\n\nA game.\n"),
			page: read(pageOf({ text: "Controls: press space to jump." })),
		});
		expect(outcome.kind).toBe("met");
		expect(value(outcome, "Hosting page")).toContain("controls");
	});

	it("is not met when neither says so and the page was read", () => {
		const outcome = howto({
			readme: readmeOf("# Game\n\nA game.\n"),
			page: read(nothing),
		});
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("How to play"),
		});
		expect(value(outcome, "Hosting page")).toBe(
			"no controls found in the page text",
		);
	});

	it("is only a warning when the page could not be read, as in a browser", () => {
		const outcome = howto({
			readme: readmeOf("# Game\n\nA game.\n"),
			page: failed({ reason: "browser-cors" }),
		});
		expect(outcome).toMatchObject({ kind: "borderline" });
		expect(value(outcome, "Hosting page")).toBe("not read here");
	});

	describe("on an itch.io page", () => {
		const onItch = (description: string, readme = "# Game\n\nA game.\n") =>
			run(
				"GAME-HOWTO",
				itchUrl,
				{
					readme: readmeOf(readme),
					...itchPage({
						browserPlay: false,
						platforms: ["windows"],
						description,
					}),
				},
				["game-download"],
			);

		it("is met when only the game's description says how to play", () => {
			const outcome = onItch("Controls: WASD to move, click to shoot.");
			expect(outcome.kind).toBe("met");
			expect(value(outcome, "itch.io description")).toBe(
				"mentions: controls, wasd, click",
			);
			expect(value(outcome, "README")).toBe(
				"no controls or how-to-play section",
			);
		});

		it("is not met when the description is there and does not say", () => {
			const outcome = onItch("A short, tense game about a lighthouse.");
			expect(outcome.kind).toBe("notMet");
			expect(value(outcome, "itch.io description")).toBe(
				"no controls found in the description",
			);
		});

		it("says so when the page has no description box", () => {
			const outcome = onItch("");
			expect(outcome.kind).toBe("notMet");
			expect(value(outcome, "itch.io description")).toBe(
				"the page has no description box",
			);
		});

		it("is still met by the README, and still shows what the description held", () => {
			const outcome = onItch("Thanks for playing!", "# Game\n\nUse WASD.\n");
			expect(outcome.kind).toBe("met");
			expect(value(outcome, "itch.io description")).toBe(
				"no controls found in the description",
			);
		});

		it("shows no description row for a page that is not on itch.io", () => {
			const outcome = howto({
				readme: readmeOf("# Game\n\nA game.\n"),
				page: read(nothing),
			});
			expect(value(outcome, "itch.io description")).toBeUndefined();
		});
	});

	it("works with no README, from the page alone", () => {
		const bare = howto({
			readme: failed({ reason: "not-found" }),
			page: read(nothing),
		});
		expect(bare.kind).toBe("notMet");
		expect(value(bare, "README")).toBe("the repository has no README");
		expect(
			howto({
				readme: failed({ reason: "not-found" }),
				page: read(pageOf({ text: "How to play: click the cards." })),
			}).kind,
		).toBe("met");
	});
});
