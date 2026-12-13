// @vitest-environment happy-dom
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { programs } from "../catalogue/programs/index.ts";
import { ownCopy, packOf } from "../catalogue/programs/test-packs.ts";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { ProgramChoice } from "./components/program-choice.tsx";
import { storageKey } from "./storage.ts";
import { fill, memoryStorage, openApp } from "./test-render.tsx";

// The program choice on the Check, Queue and Rules pages, over a recorded plain HTML, CSS and
// JavaScript project (ramazancetinkaya/snake-game): it fails the You Spud, We Spud size rule.

beforeEach(() => {
	location.hash = "";
});

afterEach(() => {
	cleanup();
	location.hash = "";
});

const recorded = () =>
	loadFixtures([
		fixtureFolder("ramazancetinkaya__snake-game"),
		pagesFolder,
		registriesFolder,
	]);

const snake = "https://github.com/ramazancetinkaya/snake-game";

/** The program choice, once the programs have loaded. */
async function programSelect(): Promise<HTMLSelectElement> {
	const select = await screen.findByLabelText("Program rules (optional)");
	await screen.findByRole("option", { name: "You Spud, We Spud" });
	return select as HTMLSelectElement;
}

async function checkSnake() {
	fill("Code URL", snake);
	fireEvent.click(screen.getByRole("button", { name: "Check" }));
	await screen.findByRole("heading", { name: /^Verdict:/ });
}

const rowOf = (ruleId: string) =>
	document.querySelector(`[data-rule="${ruleId}"]`) as HTMLElement | null;

describe("the program choice on the Check page", () => {
	it("offers no program first, and then every program there is", async () => {
		openApp(await recorded());
		const select = await programSelect();
		expect(select.value).toBe("");
		const options = within(select)
			.getAllByRole("option")
			.map((option) => option.textContent);
		expect(options).toEqual([
			"None: the universal rules only",
			...programs.map((pack) => pack.name),
		]);
		expect(
			screen.getByText(
				"Also checks the rules of one program, shown under its name.",
			),
		).toBeTruthy();
	});

	it("checks the project against the program and shows its rules under its name, apart from the others", async () => {
		openApp(await recorded());
		fireEvent.change(await programSelect(), { target: { value: "spud" } });
		await checkSnake();
		const section = screen.getByRole("region", {
			name: "Rules of You Spud, We Spud",
		});
		expect(
			within(section).getByRole("link", { name: /You Spud, We Spud's page/ }),
		).toBeTruthy();
		const failed = rowOf("PROG-SPUD-4");
		expect(failed).not.toBeNull();
		expect(section.contains(failed)).toBe(true);
		expect(failed?.textContent).toContain("Fail");
		expect(failed?.textContent).toContain("Required");
		expect(failed?.textContent).toContain("How to fix it:");
		expect(failed?.textContent).toContain("The program's page says:");
		expect(failed?.textContent).toContain("real files as they sit on disk");
		// the universal results are in their own groups, not mixed with the program's
		expect(rowOf("README-PRESENT")).not.toBeNull();
		expect(section.contains(rowOf("README-PRESENT"))).toBe(false);
	});

	it("counts the program's results on their own line under the verdict, and the verdict follows them", async () => {
		openApp(await recorded());
		fireEvent.change(await programSelect(), { target: { value: "spud" } });
		await checkSnake();
		const banner = screen.getByRole("heading", { name: /^Verdict:/ })
			.parentElement as HTMLElement;
		expect(banner.textContent).toContain("Verdict: Needs changes");
		expect(banner.textContent).toMatch(/Rules of You Spud, We Spud: 1 failed/);
	});

	it("puts rules written for other kinds of project apart, by id", async () => {
		openApp(await recorded());
		fireEvent.change(await programSelect(), { target: { value: "macondo" } });
		await checkSnake();
		const section = screen.getByRole("region", { name: "Rules of Macondo" });
		const apart = within(section).getByText(
			/Rules of Macondo written for other kinds of project/,
		);
		expect(apart.closest("details")?.textContent).toContain("PROG-MACONDO-3");
	});

	it("shows no program section for a check with no program", async () => {
		openApp(await recorded());
		await checkSnake();
		expect(screen.queryByRole("region", { name: /^Rules of / })).toBeNull();
		expect(rowOf("PROG-SPUD-4")).toBeNull();
	});

	it("judges the check on view again when another program is chosen, and again for none, asking nothing", async () => {
		const transport = await recorded();
		openApp(transport);
		fireEvent.change(await programSelect(), { target: { value: "spud" } });
		await checkSnake();
		const asked = transport.requested.length;
		fireEvent.change(await programSelect(), { target: { value: "polygon" } });
		await screen.findByRole("region", { name: "Rules of Polygon" });
		expect(
			screen.queryByRole("region", { name: "Rules of You Spud, We Spud" }),
		).toBeNull();
		fireEvent.change(await programSelect(), { target: { value: "" } });
		await waitFor(() =>
			expect(screen.queryByRole("region", { name: /^Rules of / })).toBeNull(),
		);
		expect(transport.requested).toHaveLength(asked);
	});

	it("keeps the choice for the next visit, and shows it chosen", async () => {
		const { store } = memoryStorage();
		openApp(await recorded(), { storage: store });
		fireEvent.change(await programSelect(), { target: { value: "horizons" } });
		cleanup();
		openApp(await recorded(), { storage: store });
		const select = await programSelect();
		expect(select.value).toBe("horizons");
	});

	it("names the program in the command to run for what a browser could not read", async () => {
		openApp(await recorded());
		fireEvent.change(await programSelect(), { target: { value: "spud" } });
		fill("Code URL", snake);
		fill("Playable URL", "https://ramazancetinkaya.github.io/snake-game/");
		fireEvent.click(screen.getByRole("button", { name: "Check" }));
		await screen.findByRole("heading", { name: /^Verdict:/ });
		expect(document.querySelector(".command")?.textContent).toContain(
			"--program spud",
		);
	});
});

describe("ProgramChoice", () => {
	it("waits, disabled, while a program chosen before cannot be named yet", () => {
		render(<ProgramChoice programs={[]} value="spud" onChange={() => {}} />);
		const select = screen.getByLabelText("Program rules (optional)");
		expect((select as HTMLSelectElement).disabled).toBe(true);
		expect(
			screen.getByRole("option", { name: "Loading the programs…" }),
		).toBeTruthy();
	});

	it("is not disabled when no program was chosen, even before the programs have loaded", () => {
		render(<ProgramChoice programs={[]} value="" onChange={() => {}} />);
		expect(
			(screen.getByLabelText("Program rules (optional)") as HTMLSelectElement)
				.disabled,
		).toBe(false);
	});

	it("reads an id no program has as none", () => {
		render(
			<ProgramChoice programs={programs} value="removed" onChange={() => {}} />,
		);
		expect(
			(screen.getByLabelText("Program rules (optional)") as HTMLSelectElement)
				.value,
		).toBe("");
	});

	it("says which id was chosen", () => {
		const chosen: string[] = [];
		render(
			<ProgramChoice
				programs={programs}
				value=""
				onChange={(id) => chosen.push(id)}
			/>,
		);
		fireEvent.change(screen.getByLabelText("Program rules (optional)"), {
			target: { value: "macondo" },
		});
		expect(chosen).toEqual(["macondo"]);
	});
});

describe("the program choice on the Queue page", () => {
	it("is the same choice as on the Check page, and is kept", async () => {
		const { store, values } = memoryStorage();
		const app = openApp(await recorded(), { storage: store });
		location.hash = "#/queue";
		await screen.findByRole("heading", { level: 2, name: "Queue" });
		fireEvent.change(await programSelect(), { target: { value: "spud" } });
		expect(app.settings.program.value).toBe("spud");
		expect([...values.values()].join("")).toContain('"program":"spud"');
		location.hash = "";
		expect((await programSelect()).value).toBe("spud");
	});
});

describe("the person's own packs on the Rules page", () => {
	// A pack read from what an earlier visit kept (synthetic: a built-in pack under another id and name).
	const mine = {
		...ownCopy(packOf("hackcraft")),
		name: "Mine",
	};
	const firstRule = mine.rules[0] as (typeof mine.rules)[number];

	async function rulesPage(kept: readonly unknown[]) {
		const { store, values } = memoryStorage();
		values.set(storageKey, JSON.stringify({ packs: kept }));
		const app = openApp(await recorded(), { storage: store });
		// what main.tsx does at the start when an earlier visit kept packs
		if (app.hasSavedPacks) await app.packs.load();
		location.hash = "#/rules";
		await screen.findByRole("heading", { level: 2, name: "Rules" });
		await screen.findByRole("heading", { name: "Rules of programs" });
	}

	it("lists them under their own heading, apart from the programs' packs, each with the page's words and a link", async () => {
		await rulesPage([mine]);
		await screen.findByRole("heading", { name: "Your packs" });
		const section = screen.getByRole("region", { name: "Mine" });
		const card = document.getElementById(`rule-${firstRule.id}`);
		expect(section.contains(card)).toBe(true);
		expect(card?.textContent).toContain(firstRule.says);
		const link = within(card as HTMLElement).getByRole("link");
		expect(link.getAttribute("href")).toBe(firstRule.page ?? mine.page);
		const own = screen.getByRole("heading", { name: "Your packs" })
			.parentElement as HTMLElement;
		const builtIn = screen.getByRole("heading", { name: "Rules of programs" })
			.parentElement as HTMLElement;
		expect(own.contains(card)).toBe(true);
		expect(builtIn.contains(card)).toBe(false);
	});

	it("says nothing of a program's status for a pack that holds none", async () => {
		await rulesPage([mine]);
		await screen.findByRole("heading", { name: "Your packs" });
		const section = screen.getByRole("region", { name: "Mine" });
		expect(section.querySelector("p.small")).toBeNull();
	});

	it("counts their rules with the rules of programs, and searches them with the other rules", async () => {
		await rulesPage([mine]);
		await screen.findByRole("heading", { name: "Your packs" });
		const total =
			programs.reduce((sum, pack) => sum + pack.rules.length, 0) +
			mine.rules.length;
		expect(document.querySelector(".notice")?.textContent).toMatch(
			new RegExp(`, and ${total} rules of programs$`),
		);
		fireEvent.input(screen.getByLabelText("Search the rules"), {
			target: { value: firstRule.id },
		});
		await waitFor(() =>
			expect(document.getElementById(`rule-${firstRule.id}`)).not.toBeNull(),
		);
		expect(document.getElementById("rule-PROG-MACONDO-1")).toBeNull();
		expect(document.querySelector(".notice")?.textContent).toContain(
			", and 1 rule of programs",
		);
	});

	it("shows no heading for them when the person made no pack", async () => {
		await rulesPage([]);
		expect(screen.queryByRole("heading", { name: "Your packs" })).toBeNull();
	});
});

describe("the programs on the Rules page", () => {
	async function rulesPage() {
		openApp(await recorded());
		location.hash = "#/rules";
		await screen.findByRole("heading", { level: 2, name: "Rules" });
		await screen.findByRole("heading", { name: "Rules of programs" });
	}

	it("lists every program with its rules, each with the page's words and a link to the page", async () => {
		await rulesPage();
		for (const pack of programs) {
			const section = screen.getByRole("region", { name: pack.name });
			for (const rule of pack.rules) {
				const card = document.getElementById(`rule-${rule.id}`);
				expect(section.contains(card), rule.id).toBe(true);
				expect(card?.textContent).toContain(rule.says);
				expect(card?.textContent).toContain(rule.fix);
				const link = within(card as HTMLElement).getByRole("link");
				expect(link.getAttribute("href")).toBe(rule.page ?? pack.page);
				expect(link.getAttribute("rel")).toBe("noopener noreferrer");
			}
		}
	});

	it("says each program's status with the day it was read, and that the rules of an ended program stay", async () => {
		await rulesPage();
		const statusOf = (name: string) =>
			screen.getByRole("region", { name }).querySelector("p.small")
				?.textContent;
		expect(statusOf("Macondo")).toBe(
			"The program: ended, as of 2026-12-13. Its rules stay, for late reviews and resubmissions.",
		);
		expect(statusOf("Twisted")).toBe("The program: ongoing, as of 2026-12-13.");
		expect(statusOf("You Spud, We Spud")).toBe(
			"The program: not in Hack Club's list of programs, as of 2026-12-13.",
		);
		for (const pack of programs) {
			expect(statusOf(pack.name), pack.id).toContain("as of 2026-12-13");
		}
	});

	it("says when a rule is only for one kind of project", async () => {
		await rulesPage();
		expect(
			document.getElementById("rule-PROG-MACONDO-4")?.textContent,
		).toContain("Only for a KiCad PCB project");
	});

	it("counts them beside the universal rules", async () => {
		await rulesPage();
		const total = programs.reduce((sum, pack) => sum + pack.rules.length, 0);
		expect(document.querySelector(".notice")?.textContent).toMatch(
			new RegExp(`, and ${total} rules of programs$`),
		);
	});

	it("searches them with the other rules", async () => {
		await rulesPage();
		fireEvent.input(screen.getByLabelText("Search the rules"), {
			target: { value: "easyeda" },
		});
		await waitFor(() =>
			expect(
				document.querySelectorAll('li.rule[id^="rule-PROG-"]'),
			).toHaveLength(1),
		);
		expect(document.getElementById("rule-PROG-MACONDO-4")).not.toBeNull();
		expect(document.querySelector(".notice")?.textContent).toContain(
			", and 1 rule of programs",
		);
		fireEvent.input(screen.getByLabelText("Search the rules"), {
			target: { value: "zzzznotaword" },
		});
		await waitFor(() =>
			expect(
				document.querySelectorAll('li.rule[id^="rule-PROG-"]'),
			).toHaveLength(0),
		);
		expect(
			screen.queryByRole("heading", { name: "Rules of programs" }),
		).toBeNull();
	});
});
