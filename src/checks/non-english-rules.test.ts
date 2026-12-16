// Synthetic: the READMEs are hand-made Spanish and Portuguese prose (more than 100 words each), written for the test.
// Every rule here looks for English words in a README (a section, a command's words, an emulator,
// demo login details). Where a missing word would fail or warn, a README that is not in English
// gives a review instead: a section it could not read is not a section that is missing.
import { describe, expect, it } from "vitest";
import { summariseReadme } from "../analyse/readme.ts";
import type { Facts } from "../model/facts.ts";
import type { Outcome } from "../model/outcome.ts";
import type { ProjectType } from "../model/project-type.ts";
import { pageOf, probeOf, runCheck } from "./playable-facts.ts";
import { readmeChecks } from "./readme.ts";
import { contextOf, read, readmeOf, treeOf } from "./test-facts.ts";
import { botChecks } from "./types/bots.ts";
import { extensionChecks } from "./types/extensions.ts";
import { gamePlatformChecks } from "./types/games-platform.ts";
import { hardwareBuildChecks } from "./types/hardware-build.ts";
import { installChecks } from "./types/install.ts";
import { mobileChecks } from "./types/mobile.ts";
import { modChecks } from "./types/mods.ts";
import { selfHostedChecks } from "./types/selfhosted.ts";
import { release } from "./types/test-releases.ts";
import { webChecks } from "./types/web.ts";

const body = `Este es un pequeño juego de la serpiente que hice para las clases de programación. El jugador mueve la serpiente por el tablero para comer las manzanas, y cada vez que come, la serpiente crece un poco más. Si choca contra la pared o contra su propio cuerpo, la partida termina y se guarda la puntuación más alta en el navegador. Todo el código está en un solo archivo para que sea fácil de leer y de modificar por cualquiera que quiera entender cómo funciona un juego sencillo, desde el movimiento hasta las colisiones y el cálculo de los puntos. Gracias a mis compañeros de clase por probar el juego y por todas sus ideas.`;

/** A Spanish README whose opening is one short line and whose description sits under a Spanish heading. */
const spanish = `# Serpiente\n\nUn juego pequeño.\n\n## Descripción\n\n${body}\n`;

/** A Portuguese one, for the rules whose words are in the body. */
const portuguese = `# Cobra\n\nUm jogo pequeno.\n\n## Descrição\n\nEste é um pequeno jogo da cobra que eu fiz para as aulas de programação. O jogador move a cobra pelo tabuleiro para comer as maçãs, e cada vez que come, a cobra cresce um pouco mais. Se bater na parede ou no próprio corpo, a partida termina e a maior pontuação fica guardada no navegador. Todo o código está num só arquivo para que seja fácil de ler e de alterar por qualquer pessoa que queira entender como funciona um jogo simples, do movimento até as colisões e o cálculo dos pontos. Obrigado aos colegas de turma por testarem o jogo e por todas as ideias.\n`;

const english = "# Game\n\nA small game about a lighthouse keeper.\n";

const releases = "https://github.com/o/r/releases";
const repo = "https://github.com/o/r";

const typed = (...chosen: ProjectType[]) => chosen;

function review(outcome: Outcome, looked: string) {
	expect(outcome.kind, JSON.stringify(outcome)).toBe("unavailable");
	if (outcome.kind !== "unavailable") throw new Error(outcome.kind);
	expect(outcome.why).toEqual({
		reason: "unreadable-format",
		detail: "its words are not in English",
	});
	expect(outcome.summary).toContain("does not look like it is in English");
	expect(outcome.summary).toContain("Please read the README and decide.");
	expect(outcome.evidence.map((item) => item.label)).toEqual(
		expect.arrayContaining(["Language of the README", "The rule looked for"]),
	);
	expect(
		outcome.evidence.find((item) => item.label === "The rule looked for")
			?.value,
	).toContain(looked);
}

describe("the READMEs of this file", () => {
	it.each([
		["Spanish", spanish],
		["Portuguese", portuguese],
	])("%s is not read as English", (_, markdown) => {
		expect(summariseReadme(markdown).language.english).toBe(false);
	});

	it("the English one is, as is any README too short to guess from", () => {
		expect(summariseReadme(english).language.english).toBe(true);
	});
});

describe("README-WHAT", () => {
	const what = (markdown: string) =>
		readmeChecks["README-WHAT"]?.(contextOf({ readme: readmeOf(markdown) }));

	it("is for a person to read when a short opening has its description under a heading in another language", () => {
		const outcome = what(spanish);
		if (outcome === undefined) throw new Error("no check");
		review(outcome, "an 'About' section");
	});

	it("is still a warning for the same shape in English", () => {
		const markdown = spanish
			.replace("## Descripción", "## Notes")
			.replace(
				body,
				"Words about the game, but under a heading that is not an about section. ".repeat(
					12,
				),
			);
		expect(what(markdown)?.kind).toBe("borderline");
	});

	it("still fails a README with no prose of its own, whatever the language", () => {
		expect(what("# Serpiente\n\n![a](https://example.com/a.png)\n")?.kind).toBe(
			"notMet",
		);
	});

	it("is met by a paragraph of its own, in any language", () => {
		expect(
			what(
				`# Serpiente\n\nUn juego de la serpiente para jugar en el navegador.\n`,
			)?.kind,
		).toBe("met");
	});
});

describe("WEB-NO-LOGIN", () => {
	const url = "https://app.example.com/";
	const walled = (markdown: string): Outcome =>
		runCheck(webChecks, "WEB-NO-LOGIN", url, typed("web-app"), {
			playable: read(probeOf({ url })),
			page: read(pageOf({ url, passwordFields: 1 })),
			readme: readmeOf(markdown),
		});

	it("asks for a read when a sign-in wall has no demo details in words the rule knows and the README is not in English", () => {
		review(
			walled(`${spanish}\nUsuario de prueba: demo, clave: demo123.\n`),
			"demo login details",
		);
	});

	it("is still not met for an English README with no demo details", () => {
		expect(walled(english).kind).toBe("notMet");
	});

	it("is still met when the demo details are in words the rule knows", () => {
		expect(walled(`${spanish}\nDemo login: demo / demo123.\n`).kind).toBe(
			"met",
		);
	});

	it("passes a page with no wall, in any language", () => {
		const outcome = runCheck(webChecks, "WEB-NO-LOGIN", url, typed("web-app"), {
			playable: read(probeOf({ url })),
			page: read(pageOf({ url })),
			readme: readmeOf(spanish),
		});
		expect(outcome.kind).toBe("met");
	});
});

describe("GAME-EMU-LINK", () => {
	const emu = (markdown: string, ...files: [string][]): Outcome =>
		runCheck(
			gamePlatformChecks,
			"GAME-EMU-LINK",
			releases,
			typed("game-platform"),
			{
				...release(...files),
				readme: readmeOf(markdown),
			},
		);

	it("asks for a read when a release has the build and the README does not name an emulator in English", () => {
		review(emu(spanish, ["game.gb"]), "an emulator");
	});

	it("is still not met for an English README that names none", () => {
		expect(emu(english, ["game.gb"]).kind).toBe("notMet");
	});

	it("is still not met for a release with no build, whatever the language: that is not about words", () => {
		expect(emu(spanish, ["notes.txt"])).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("build file"),
		});
	});
});

describe("GAME-NO-EMU-VIDEO", () => {
	const video = (markdown: string): Outcome =>
		runCheck(
			gamePlatformChecks,
			"GAME-NO-EMU-VIDEO",
			repo,
			typed("game-platform"),
			{
				readme: readmeOf(markdown),
			},
		);

	it("asks for a read when there is no video and the README does not name an emulator in English", () => {
		review(video(spanish), "an online emulator");
	});

	it("is still not met for an English README with neither", () => {
		expect(video(english).kind).toBe("notMet");
	});

	it("is still not applicable when the README names an emulator", () => {
		expect(
			video(`${spanish}\nSe juega en el emulador mGBA emulator.\n`).kind,
		).toBe("notApplicable");
	});
});

describe("MOB-SIDELOAD-STEPS", () => {
	const sideload = (markdown: string): Outcome =>
		runCheck(
			mobileChecks,
			"MOB-SIDELOAD-STEPS",
			releases,
			typed("mobile-app"),
			{
				...release(["app.apk"]),
				readme: readmeOf(markdown),
			},
		);

	it("asks for a read when the README has no sideloading words in English and is not in English", () => {
		review(sideload(portuguese), "installing the APK or IPA");
	});

	it("is still not met for an English README without them, and met with them", () => {
		expect(sideload(english).kind).toBe("notMet");
		expect(sideload(`${portuguese}\nUse adb install app.apk.\n`).kind).toBe(
			"met",
		);
	});
});

describe("INSTALL-STEPS", () => {
	const install = (markdown: string, types: ProjectType[]): Outcome =>
		runCheck(installChecks, "INSTALL-STEPS", releases, types, {
			...release(["app.exe"]),
			readme: readmeOf(markdown),
		});

	it("asks for a read, for a desktop app that only warns, when the README is not in English", () => {
		review(install(spanish, typed("desktop-app")), "special steps");
	});

	it("still warns for an English README, and still asks a person for a game", () => {
		expect(install(english, typed("desktop-app")).kind).toBe("borderline");
		expect(install(spanish, typed("game-download")).kind).toBe("needsPerson");
	});
});

describe("EXT-PENDING", () => {
	const pending = (markdown: string): Outcome =>
		runCheck(
			extensionChecks,
			"EXT-PENDING",
			releases,
			typed("browser-extension"),
			{
				readme: readmeOf(markdown),
			},
		);

	it("asks for a read when the README has no load steps in English and is not in English", () => {
		review(pending(portuguese), "loading the extension");
	});

	it("is still not met for an English README without load steps", () => {
		expect(pending(english).kind).toBe("notMet");
	});
});

describe("the questions that said the README lacked something", () => {
	const note = "does not look like it is in English";
	const facts = (markdown: string): Partial<Facts> => ({
		readme: readmeOf(markdown),
	});

	it("MOD-FEE-FALLBACK does not tell a README in another language to add its steps", () => {
		const outcome = runCheck(
			modChecks,
			"MOD-FEE-FALLBACK",
			releases,
			typed("mod-plugin"),
			facts(spanish),
		);
		if (outcome.kind !== "needsPerson") throw new Error(outcome.kind);
		expect(outcome.summary).toContain(note);
		expect(outcome.summary).not.toContain("add them");
		const english1 = runCheck(
			modChecks,
			"MOD-FEE-FALLBACK",
			releases,
			typed("mod-plugin"),
			facts(english),
		);
		if (english1.kind !== "needsPerson") throw new Error(english1.kind);
		expect(english1.summary).toContain("add them");
	});

	it("BOT-SELFHOST-EXCEPTION does not tell it to add self-hosting steps", () => {
		const outcome = runCheck(
			botChecks,
			"BOT-SELFHOST-EXCEPTION",
			repo,
			typed("bot"),
			facts(spanish),
		);
		if (outcome.kind !== "needsPerson") throw new Error(outcome.kind);
		expect(outcome.summary).toContain(note);
		expect(outcome.summary).not.toContain("add detailed steps");
	});

	it("HW-README-BUILD says that it may be there", () => {
		const check = hardwareBuildChecks["HW-README-BUILD"];
		if (!check) throw new Error("no check");
		const outcome = check(contextOf({ readme: readmeOf(spanish) }));
		if (outcome.kind !== "needsPerson") throw new Error(outcome.kind);
		expect(outcome.summary).toContain(note);
		const plain = check(contextOf({ readme: readmeOf(english) }));
		if (plain.kind !== "needsPerson") throw new Error(plain.kind);
		expect(plain.summary).not.toContain(note);
	});
});

describe("SELF-INSTALL-OR-DEMO, a Home Assistant project", () => {
	const homeAssistant = {
		"an integration or a card for HACS": ["hacs.json", "dist/serpiente.js"],
		"an add-on repository": [
			"repository.yaml",
			"serpiente/config.yaml",
			"serpiente/Dockerfile",
		],
	};
	const run = (paths: string[], markdown: string) =>
		runCheck(
			selfHostedChecks,
			"SELF-INSTALL-OR-DEMO",
			repo,
			typed("self-hosted"),
			{ tree: read(treeOf(...paths)), readme: readmeOf(markdown) },
		);

	it.each(Object.entries(homeAssistant))(
		"asks for a read of %s when the README is not in English and no link or command installs it",
		(_, paths) => {
			review(run(paths, spanish), "how it installs through HACS");
		},
	);

	it.each(Object.entries(homeAssistant))(
		"still fails %s whose README is in English and has no install",
		(_, paths) => {
			expect(run(paths, english).kind).toBe("notMet");
		},
	);

	it("is met by the one-click link whatever the language the README is in", () => {
		const link =
			"[Instalar](https://my.home-assistant.io/redirect/hacs_repository/?owner=o&repository=r&category=integration)";
		expect(run(["hacs.json"], `${spanish}\n${link}\n`).kind).toBe("met");
	});

	it("fails a project that is neither, as before, whatever the language", () => {
		expect(run(["server.go", "Dockerfile"], spanish).kind).toBe("notMet");
	});
});
