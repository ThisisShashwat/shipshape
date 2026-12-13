// The program packs a person made, kept in this browser. This is a file of its own, fetched when a
// pack is needed (the Packs page, a saved pack to choose, a check that names one): it holds the
// validator of packs, which the first file does not need. What `storage.ts` keeps is the raw list;
// this is where it is checked, so a value that is not a pack (an old version, or a hand-edited
// entry) is dropped and never reaches the engine.
import type { Signal } from "@preact/signals";
import { parsePack, validatePack } from "../catalogue/programs/validate.ts";
import type { ProgramPack } from "../model/program.ts";
import { maxPacks, type Persistence } from "./storage.ts";

/** What saving or importing a pack answered: it is kept, or why it was not. */
export type PackResult =
	| { ok: true; pack: ProgramPack }
	| { ok: false; errors: readonly string[] };

/** The packs in a saved list that are packs, the first of each id. */
function validOnes(raw: readonly unknown[]): ProgramPack[] {
	const packs: ProgramPack[] = [];
	for (const value of raw) {
		const checked = validatePack(value);
		if (checked.ok && !packs.some((pack) => pack.id === checked.pack.id)) {
			packs.push(checked.pack);
		}
	}
	return packs;
}

/**
 * The person's packs. `packs` is the app's signal for them (the program choice and the checks read
 * it from the start); this fills it from what was kept and changes it as packs are saved or removed.
 */
export function createPackStore(options: {
	persistence: Persistence;
	raw: readonly unknown[];
	packs: Signal<readonly ProgramPack[]>;
}) {
	const { persistence, packs } = options;
	packs.value = validOnes(options.raw);

	function keep(next: readonly ProgramPack[]): void {
		packs.value = next;
		persistence.update({ packs: next });
	}

	/**
	 * Keep a pack that has passed the validator. Its id must not be one of `reserved` (the programs
	 * shipshape has rules for) and must not be another of the person's packs, unless it is the pack
	 * being edited (`replacing`, the id it had), which it takes the place of.
	 */
	function save(
		value: unknown,
		reserved: readonly string[],
		replacing?: string,
	): PackResult {
		const checked = validatePack(value);
		if (!checked.ok) return checked;
		const { pack } = checked;
		if (reserved.includes(pack.id)) {
			return {
				ok: false,
				errors: [
					`the id '${pack.id}' is the id of a program shipshape has rules for: choose another`,
				],
			};
		}
		const others = packs.value.filter((one) => one.id !== replacing);
		if (others.some((one) => one.id === pack.id)) {
			return {
				ok: false,
				errors: [
					`you already have a pack with the id '${pack.id}': edit that one, delete it, or choose another id`,
				],
			};
		}
		const at = packs.value.findIndex((one) => one.id === replacing);
		if (at === -1 && others.length >= maxPacks) {
			return {
				ok: false,
				errors: [
					`${maxPacks} packs are kept, and that is the most: delete one first`,
				],
			};
		}
		keep(
			at === -1
				? [...others, pack]
				: packs.value.map((one, index) => (index === at ? pack : one)),
		);
		return { ok: true, pack };
	}

	return {
		packs,
		save,
		/** Keep the pack a file holds. */
		importText(text: string, reserved: readonly string[]): PackResult {
			const checked = parsePack(text);
			return checked.ok ? save(checked.pack, reserved) : checked;
		},
		remove(id: string): void {
			keep(packs.value.filter((pack) => pack.id !== id));
		},
		/** Forget them all (the settings' "clear everything"). */
		clear(): void {
			packs.value = [];
		},
	};
}

export type PackStore = ReturnType<typeof createPackStore>;
