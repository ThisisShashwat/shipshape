// @vitest-environment happy-dom
import {
	cleanup,
	fireEvent,
	screen,
	waitFor,
	within,
} from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { programs } from "../catalogue/programs/index.ts";
import { ownCopy, packOf } from "../catalogue/programs/test-packs.ts";
import { FixtureTransport } from "../fetch/fixture.ts";
import { storageKey } from "./storage.ts";
import { memoryStorage, openApp } from "./test-render.tsx";

// The Packs page: a list of the person's own packs, a form to make or change one, and a file to
// bring one in or take one out. Nothing is read from any site, so the transport has nothing.

beforeEach(() => {
	location.hash = "";
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

const nothing = () => FixtureTransport.fromRecordings([]);

async function goToPacks() {
	location.hash = "#/packs";
	await screen.findByRole("heading", { level: 2, name: "Packs" });
}

const click = (name: string | RegExp) =>
	fireEvent.click(screen.getByRole("button", { name }));
const type = (label: string | RegExp, value: string) =>
	fireEvent.input(screen.getByLabelText(label), { target: { value } });
const field = (label: string | RegExp) =>
	screen.getByLabelText(label) as HTMLInputElement;
const status = () => document.querySelector(".notice")?.textContent;

/** Fill the form of a new pack so that it can be saved. */
function fillMini() {
	type("Name", "Mini");
	type("The program's public page", "https://example.org/mini");
	type("Title", "A .gitignore file");
	type("File names or patterns", ".gitignore");
	type(
		/How to fix it/,
		"Add a .gitignore file that leaves out node_modules and .env.",
	);
	type(
		/The sentence of the program's page/,
		"A .gitignore that excludes node_modules.",
	);
}

async function makeMini() {
	click("Make a pack");
	await screen.findByRole("form", { name: "Make a pack" });
	fillMini();
	click("Save the pack");
	await screen.findByText(/Saved the pack Mini/);
}

describe("the page", () => {
	it("says there are no packs yet, and explains what a pack is", async () => {
		openApp(nothing());
		await goToPacks();
		expect(screen.getByText("You have not made a pack yet.")).toBeDefined();
		expect(document.body.textContent).toContain("--program-file pack.json");
		expect(document.title).toBe("Packs · shipshape");
	});

	it("is in the navigation", async () => {
		openApp(nothing());
		expect(
			within(screen.getByRole("navigation", { name: "Pages" })).getByRole(
				"link",
				{ name: "Packs" },
			),
		).toBeDefined();
	});
});

describe("making a pack", () => {
	it("takes the id from the name, saves, lists the pack, and keeps it in the browser", async () => {
		const { store, values } = memoryStorage();
		openApp(nothing(), { storage: store });
		await goToPacks();
		click("Make a pack");
		await screen.findByRole("form", { name: "Make a pack" });
		type("Name", "Mini");
		expect(field("Id").value).toBe("mini");
		expect(document.body.textContent).toContain("PROG-MINI-1");
		fillMini();
		click("Save the pack");
		expect(
			(await screen.findByText(/Saved the pack Mini/)).textContent,
		).toContain("Saved the pack Mini (1 rule). Choose it under Program rules");
		expect(screen.queryByRole("form")).toBeNull();
		expect(
			screen.getByRole("heading", { level: 4, name: /Mini/ }).textContent,
		).toContain("mini");
		const saved = JSON.parse(values.get(storageKey) ?? "{}").packs;
		expect(saved).toHaveLength(1);
		expect(saved[0]).toMatchObject({ id: "mini", name: "Mini" });
		expect(saved[0].rules[0]).toMatchObject({
			id: "PROG-MINI-1",
			predicate: { kind: "filesPresent", globs: [".gitignore"] },
		});
	});

	it("lists every reason a pack cannot be saved, and keeps the form as it was", async () => {
		openApp(nothing());
		await goToPacks();
		click("Make a pack");
		await screen.findByRole("form", { name: "Make a pack" });
		type("Name", "Mini");
		click("Save the pack");
		const alert = await screen.findByRole("alert");
		expect(alert.textContent).toContain("The pack was not saved:");
		expect(alert.textContent).toContain("rule 1 title must be");
		expect(alert.textContent).toContain(
			"rule 1 fix must be 20 to 400 characters",
		);
		expect(alert.textContent).toContain(
			"rule 1 predicate globs must be a list",
		);
		expect(field("Name").value).toBe("Mini");

		fillMini();
		click("Save the pack");
		await screen.findByText(/Saved the pack Mini/);
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("refuses the id of a program shipshape has rules for", async () => {
		openApp(nothing());
		await goToPacks();
		click("Make a pack");
		await screen.findByRole("form", { name: "Make a pack" });
		fillMini();
		type("Id", "macondo");
		click("Save the pack");
		expect((await screen.findByRole("alert")).textContent).toContain(
			"the id 'macondo' is the id of a program shipshape has rules for",
		);
	});

	it("refuses a second pack with the id of the first", async () => {
		openApp(nothing());
		await goToPacks();
		await makeMini();
		click("Make a pack");
		await screen.findByRole("form", { name: "Make a pack" });
		fillMini();
		click("Save the pack");
		expect((await screen.findByRole("alert")).textContent).toContain(
			"you already have a pack with the id 'mini'",
		);
	});

	it("cancels without keeping anything", async () => {
		openApp(nothing());
		await goToPacks();
		click("Make a pack");
		await screen.findByRole("form", { name: "Make a pack" });
		fillMini();
		click("Cancel");
		expect(screen.queryByRole("form")).toBeNull();
		expect(screen.getByText("You have not made a pack yet.")).toBeDefined();
	});

	it("starts from a copy of a program's pack, with its rules ready to change and no status of the program's", async () => {
		const { store, values } = memoryStorage();
		openApp(nothing(), { storage: store });
		await goToPacks();
		await waitFor(() =>
			expect(
				within(screen.getByLabelText("Start from")).getAllByRole("option"),
			).toHaveLength(programs.length + 1),
		);
		fireEvent.change(screen.getByLabelText("Start from"), {
			target: { value: "macondo" },
		});
		click("Make a pack");
		await screen.findByRole("form", { name: "Make a pack" });
		expect(field("Name").value).toBe("Macondo, my version");
		expect(field("Id").value).toBe("mymacondo");
		for (const number of [1, 2, 3, 4]) {
			expect(
				screen.getByRole("group", { name: `Rule ${number}` }),
			).toBeDefined();
		}
		// Rule 4 has a condition, and the form shows it.
		const four = within(screen.getByRole("group", { name: "Rule 4" }));
		expect(four.getByText("The other test")).toBeDefined();
		expect(
			(
				four.getByLabelText(
					/What a project that meets it has/,
				) as HTMLInputElement
			).value,
		).toBe("a KiCad PCB project");
		click("Save the pack");
		await screen.findByText(/Saved the pack Macondo, my version \(4 rules\)/);
		// Macondo is "ended" in the list; the copy is the person's own pack and says nothing of that.
		const [saved] = JSON.parse(values.get(storageKey) ?? "{}").packs;
		expect(saved).toMatchObject({ id: "mymacondo" });
		expect(saved).not.toHaveProperty("status");
		expect(saved).not.toHaveProperty("statusObserved");
	});
});

describe("the fields of a rule", () => {
	async function openForm() {
		openApp(nothing());
		await goToPacks();
		click("Make a pack");
		await screen.findByRole("form", { name: "Make a pack" });
	}

	it("changes with the kind of test: a list, a number, or both", async () => {
		await openForm();
		const kind = () =>
			screen.getByLabelText("What it checks") as HTMLSelectElement;
		expect(screen.getByLabelText("File names or patterns")).toBeDefined();
		expect(screen.queryByLabelText(/At least this many topics/)).toBeNull();

		fireEvent.change(kind(), { target: { value: "topicsAtLeast" } });
		expect(field(/At least this many topics/).value).toBe("1");
		expect(screen.queryByLabelText("File names or patterns")).toBeNull();

		fireEvent.change(kind(), { target: { value: "languagesWithin" } });
		expect(screen.getByLabelText("Allowed languages")).toBeDefined();
		expect(field(/Languages with at least this share/).value).toBe("10");
	});

	it("shows a menu, not a box to type in, for a test that is a choice, and a list again for another kind", async () => {
		await openForm();
		const kind = () =>
			screen.getByLabelText("What it checks") as HTMLSelectElement;
		const feature = () =>
			screen.getByLabelText(
				"What the pages must not hold",
			) as HTMLSelectElement;
		fireEvent.change(kind(), { target: { value: "pagesWithout" } });
		expect(feature().tagName).toBe("SELECT");
		expect(feature().value).toBe("css");
		expect(screen.queryByLabelText("File names or patterns")).toBeNull();
		fireEvent.change(feature(), { target: { value: "javascript" } });
		expect(feature().value).toBe("javascript");
		// the word of a choice is not text for a list of file names
		fireEvent.change(kind(), { target: { value: "filesPresent" } });
		expect(screen.queryByLabelText("What the pages must not hold")).toBeNull();
		expect(field("File names or patterns").value).toBe("");
	});

	it("adds a rule and takes one out, numbering the rest", async () => {
		await openForm();
		click("Add a rule");
		expect(screen.getByRole("group", { name: "Rule 2" })).toBeDefined();
		click("Remove rule 2");
		expect(screen.queryByRole("group", { name: "Rule 2" })).toBeNull();
		expect(screen.queryByRole("button", { name: /Remove rule/ })).toBeNull();
	});

	it("offers the kinds of project when the rule is for some of them only", async () => {
		await openForm();
		expect(
			screen.queryByRole("group", { name: "Kinds of project" }),
		).toBeNull();
		fireEvent.change(screen.getByLabelText("Who it is for"), {
			target: { value: "types" },
		});
		const kinds = within(
			screen.getByRole("group", { name: "Kinds of project" }),
		);
		fireEvent.click(kinds.getByLabelText("hardware"));
		expect((kinds.getByLabelText("hardware") as HTMLInputElement).checked).toBe(
			true,
		);
		expect((kinds.getByLabelText("cli") as HTMLInputElement).checked).toBe(
			false,
		);
	});

	it("shows a second test only when the rule is for some projects", async () => {
		await openForm();
		expect(screen.queryByText("The other test")).toBeNull();
		fireEvent.click(
			screen.getByLabelText("Only for projects that meet another test"),
		);
		expect(screen.getByText("The other test")).toBeDefined();
	});
});

describe("changing and deleting", () => {
	it("opens a pack to edit it, and saves the change in the same place", async () => {
		openApp(nothing());
		await goToPacks();
		await makeMini();
		click("Edit Mini");
		await screen.findByRole("form", { name: "Edit a pack" });
		expect(field("Name").value).toBe("Mini");
		type("Name", "Mini two");
		// The id stays: it was not following the name any more.
		expect(field("Id").value).toBe("mini");
		click("Save the pack");
		await screen.findByText(/Saved the pack Mini two/);
		expect(screen.getAllByRole("heading", { level: 4 })).toHaveLength(1);
	});

	it("asks before deleting, and keeps the pack when the answer is no", async () => {
		openApp(nothing());
		await goToPacks();
		await makeMini();
		click("Delete Mini");
		expect(screen.getByRole("alert").textContent).toContain("Delete Mini?");
		click("Keep it");
		expect(screen.queryByRole("alert")).toBeNull();
		expect(
			screen.getByRole("heading", { level: 4, name: /Mini/ }),
		).toBeDefined();

		click("Delete Mini");
		click("Yes, delete it");
		expect(screen.queryByRole("heading", { level: 4 })).toBeNull();
		expect(status()).toBe("Deleted the pack Mini.");
		expect(screen.getByText("You have not made a pack yet.")).toBeDefined();
	});
});

describe("export and import", () => {
	function captureDownload() {
		const blobs: Blob[] = [];
		const names: string[] = [];
		URL.createObjectURL = (blob: Blob | MediaSource) => {
			blobs.push(blob as Blob);
			return "blob:test";
		};
		URL.revokeObjectURL = () => undefined;
		vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
			this: HTMLAnchorElement,
		) {
			names.push(this.download);
		});
		return { blobs, names };
	}

	const chooseFile = (text: string) => {
		const input = screen.getByLabelText(
			"Import a pack file",
		) as HTMLInputElement;
		const file = new File([text], "pack.json", { type: "application/json" });
		Object.defineProperty(input, "files", {
			value: [file],
			configurable: true,
		});
		fireEvent.change(input);
	};

	it("exports a pack as a file the command line reads, and imports it into another browser", async () => {
		const first = openApp(nothing());
		await goToPacks();
		await makeMini();
		const { blobs, names } = captureDownload();
		click("Export Mini");
		expect(names).toEqual(["shipshape-pack-mini.json"]);
		const text = (await blobs[0]?.text()) ?? "";
		expect(JSON.parse(text)).toEqual(first.customPacks.value[0]);
		cleanup();

		const second = openApp(nothing());
		await goToPacks();
		chooseFile(text);
		await screen.findByText(/Imported the pack Mini \(1 rule\)/);
		expect(second.customPacks.value.map((pack) => pack.id)).toEqual(["mini"]);
		expect(
			screen.getByRole("heading", { level: 4, name: /Mini/ }),
		).toBeDefined();
	});

	it("says why a file is not a pack, and keeps nothing", async () => {
		const app = openApp(nothing());
		await goToPacks();
		chooseFile("this is not JSON");
		const alert = await screen.findByRole("alert");
		expect(alert.textContent).toContain("The file was not imported:");
		expect(alert.textContent).toContain("The text is not JSON");
		expect(app.customPacks.value).toEqual([]);
	});

	it("says every reason a file is not a valid pack", async () => {
		openApp(nothing());
		await goToPacks();
		chooseFile(
			JSON.stringify({
				id: "x",
				name: "",
				page: "http://x",
				readOn: "no",
				rules: [],
			}),
		);
		const alert = await screen.findByRole("alert");
		expect(alert.textContent).toContain("the pack's name must be");
		expect(alert.textContent).toContain(
			"the pack's page must be an https address",
		);
		expect(alert.textContent).toContain("readOn must be a date");
		expect(alert.textContent).toContain(
			"rules must be a list with at least one rule",
		);
	});

	it("refuses a file whose id is a program's", async () => {
		openApp(nothing());
		await goToPacks();
		chooseFile(JSON.stringify(packOf("macondo")));
		expect((await screen.findByRole("alert")).textContent).toContain(
			"the id 'macondo' is the id of a program shipshape has rules for",
		);
	});
});

describe("the packs in the program choice", () => {
	const choice = () =>
		screen.getByLabelText(/Program rules/) as HTMLSelectElement;

	it("are listed under Your packs on the Check page once made", async () => {
		openApp(nothing());
		await goToPacks();
		await makeMini();
		location.hash = "#/check";
		await screen.findByRole("heading", { level: 2, name: "Check a project" });
		await waitFor(() =>
			expect(
				within(choice()).getByRole("option", { name: "Mini" }),
			).toBeDefined(),
		);
		const group = choice().querySelector("optgroup");
		expect(group?.getAttribute("label")).toBe("Your packs");
		fireEvent.change(choice(), { target: { value: "mini" } });
		expect(choice().value).toBe("mini");
	});

	it("are listed on the Queue page too", async () => {
		const app = openApp(nothing());
		const store = await app.packs.load();
		store.save(
			{ ...ownCopy(packOf("hackcraft")), name: "Mine" },
			programs.map((pack) => pack.id),
		);
		location.hash = "#/queue";
		await screen.findByRole("heading", { level: 2, name: "Queue" });
		await waitFor(() =>
			expect(
				within(choice()).getByRole("option", { name: "Mine" }),
			).toBeDefined(),
		);
		expect(choice().querySelector("optgroup")?.getAttribute("label")).toBe(
			"Your packs",
		);
	});

	it("show as loading, and not as none, while a pack kept from earlier has not been read", async () => {
		const { store } = memoryStorage();
		const first = openApp(nothing(), { storage: store });
		const made = await first.packs.load();
		made.save(
			ownCopy(packOf("hackcraft")),
			programs.map((pack) => pack.id),
		);
		first.settings.setProgram("myhackcraft");
		cleanup();

		const second = openApp(nothing(), { storage: store });
		expect(second.hasSavedPacks).toBe(true);
		await waitFor(() => expect(choice().disabled).toBe(true));
		expect(choice().options[0]?.textContent).toBe("Loading the programs…");
		await second.packs.load();
		await waitFor(() => expect(choice().disabled).toBe(false));
		expect(choice().value).toBe("myhackcraft");
	});
});
