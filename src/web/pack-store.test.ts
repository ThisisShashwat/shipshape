import { signal } from "@preact/signals";
import { describe, expect, it } from "vitest";
import { programs } from "../catalogue/programs/index.ts";
import { ownCopy } from "../catalogue/programs/test-packs.ts";
import type { ProgramPack } from "../model/program.ts";
import { createPackStore } from "./pack-store.ts";
import {
	createPersistence,
	maxPacks,
	parseSaved,
	storageKey,
} from "./storage.ts";
import { memoryStorage } from "./test-render.tsx";

// The person's own packs: kept in the browser, checked when the code of this file arrives, and
// never allowed to take a built-in program's id. Packs here are copies of the built-in ones under
// other ids (synthetic).

const builtIn = programs.map((pack) => pack.id);
const mine = (id: string): ProgramPack => ({
	...ownCopy(programs[0] as ProgramPack),
	id,
	rules: (programs[0] as ProgramPack).rules.map((rule, index) => ({
		...rule,
		id: `PROG-${id.toUpperCase()}-${index + 1}`,
	})),
});

function open(raw: readonly unknown[] = []) {
	const { store, values } = memoryStorage();
	const persistence = createPersistence(store);
	const packs = signal<readonly ProgramPack[]>([]);
	const made = createPackStore({ persistence, raw, packs });
	/** What is kept now, read back the way the next visit reads it. */
	const kept = () => parseSaved(values.get(storageKey)).packs;
	return { made, packs, kept, values };
}

describe("loading what was kept", () => {
	it("starts with the packs that are packs, and drops anything else", () => {
		const { packs } = open([
			mine("one"),
			{ id: "broken" },
			"text",
			null,
			mine("two"),
		]);
		expect(packs.value.map((pack) => pack.id)).toEqual(["one", "two"]);
	});

	it("keeps the first of two packs with one id", () => {
		const first = mine("same");
		const second = { ...mine("same"), name: "Other" };
		expect(open([first, second]).packs.value).toEqual([first]);
	});
});

describe("saving a pack", () => {
	it("keeps a new pack and writes it where the next visit reads it", () => {
		const { made, packs, kept } = open();
		const result = made.save(mine("one"), builtIn);
		expect(result.ok).toBe(true);
		expect(packs.value.map((pack) => pack.id)).toEqual(["one"]);
		expect(kept()).toEqual([mine("one")]);
	});

	it("takes the place of the pack being edited, in the same position, and may rename it", () => {
		const { made, packs } = open([mine("one"), mine("two"), mine("three")]);
		const renamed = { ...mine("renamed"), name: "Renamed" };
		expect(made.save(renamed, builtIn, "two").ok).toBe(true);
		expect(packs.value.map((pack) => pack.id)).toEqual([
			"one",
			"renamed",
			"three",
		]);
	});

	it("saves the same id again when it is the pack being edited", () => {
		const { made, packs } = open([mine("one")]);
		const edited = { ...mine("one"), name: "Edited" };
		expect(made.save(edited, builtIn, "one").ok).toBe(true);
		expect(packs.value).toEqual([edited]);
	});

	it("refuses the id of a program shipshape has rules for", () => {
		const { made, packs } = open();
		const result = made.save(mine("macondo"), builtIn);
		expect(result).toEqual({
			ok: false,
			errors: [
				"the id 'macondo' is the id of a program shipshape has rules for: choose another",
			],
		});
		expect(packs.value).toEqual([]);
	});

	it("refuses the id of another pack of the person's", () => {
		const { made, packs } = open([mine("one"), mine("two")]);
		const result = made.save(mine("one"), builtIn, "two");
		expect(result.ok).toBe(false);
		expect(result.ok === false && result.errors[0]).toContain(
			"you already have a pack with the id 'one'",
		);
		expect(packs.value.map((pack) => pack.id)).toEqual(["one", "two"]);
	});

	it("refuses a new pack with an id the person already has", () => {
		const { made } = open([mine("one")]);
		expect(made.save(mine("one"), builtIn).ok).toBe(false);
	});

	it("refuses a pack that is not valid, and says every reason", () => {
		const { made, packs } = open();
		const result = made.save({ ...mine("one"), name: "", page: "x" }, builtIn);
		expect(result.ok).toBe(false);
		expect(result.ok === false && result.errors).toHaveLength(2);
		expect(packs.value).toEqual([]);
	});

	it(`keeps ${maxPacks} packs at the most`, () => {
		const ids = Array.from({ length: maxPacks }, (_, index) => `pack${index}`);
		const { made, packs } = open(ids.map(mine));
		expect(packs.value).toHaveLength(maxPacks);
		const result = made.save(mine("onemore"), builtIn);
		expect(result.ok === false && result.errors[0]).toContain(
			"delete one first",
		);
		// Editing one of them is not adding one.
		expect(
			made.save({ ...mine("pack3"), name: "Edited" }, builtIn, "pack3").ok,
		).toBe(true);
	});
});

describe("importing the text of a file", () => {
	it("keeps the pack of a file", () => {
		const { made, packs } = open();
		const result = made.importText(
			JSON.stringify(mine("filed"), null, 2),
			builtIn,
		);
		expect(result.ok).toBe(true);
		expect(packs.value.map((pack) => pack.id)).toEqual(["filed"]);
	});

	it("says when the text is not JSON", () => {
		const { made } = open();
		expect(made.importText("{", builtIn)).toEqual({
			ok: false,
			errors: ["The text is not JSON: a pack file is one JSON object"],
		});
	});

	it("refuses a pack whose id is taken, and keeps the one there", () => {
		const { made, packs } = open([mine("one")]);
		const other = { ...mine("one"), name: "Other" };
		expect(made.importText(JSON.stringify(other), builtIn).ok).toBe(false);
		expect(packs.value[0]?.name).toBe(mine("one").name);
	});
});

describe("removing and clearing", () => {
	it("removes one pack and writes the rest", () => {
		const { made, packs, kept } = open([mine("one"), mine("two")]);
		made.remove("one");
		expect(packs.value.map((pack) => pack.id)).toEqual(["two"]);
		expect(kept()).toEqual([mine("two")]);
	});

	it("clears the packs in memory (the storage is cleared by the app)", () => {
		const { made, packs } = open([mine("one")]);
		made.clear();
		expect(packs.value).toEqual([]);
	});
});

describe("what storage keeps", () => {
	it("holds at most the packs a person may keep, and never anything that is not a list", () => {
		const many = Array.from({ length: maxPacks + 5 }, (_, index) => ({
			n: index,
		}));
		expect(parseSaved(JSON.stringify({ packs: many })).packs).toHaveLength(
			maxPacks,
		);
		expect(parseSaved(JSON.stringify({ packs: "x" })).packs).toEqual([]);
		expect(parseSaved(JSON.stringify({})).packs).toEqual([]);
	});
});
