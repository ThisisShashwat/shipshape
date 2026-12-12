import { signal } from "@preact/signals";
import type { Transport } from "../fetch/transport.ts";
import {
	type CheckForm,
	type CheckState,
	checkProject,
	emptyForm,
} from "./check-run.ts";

/**
 * What the check page shows and changes: the form, and how far the check has got. One store is made
 * for the app (and one for each test), so nothing is kept in a module and two apps never share state.
 */
export function createCheckStore(transport: Transport, now?: () => Date) {
	const form = signal<CheckForm>(emptyForm);
	const state = signal<CheckState>({ status: "idle" });

	/** Check what the form holds now. A check already under way is left to finish. */
	async function run(): Promise<void> {
		if (state.value.status === "running") return;
		state.value = { status: "running" };
		state.value = await checkProject(form.value, transport, now ? { now } : {});
	}

	return { form, state, run };
}

export type CheckStore = ReturnType<typeof createCheckStore>;
