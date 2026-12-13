import type { Signal } from "@preact/signals";
import { createContext } from "preact";
import { useContext } from "preact/hooks";
import type { ProgramPack } from "../model/program.ts";

/** What the program choice needs to know of the packs the person made. */
export type OwnPacks = {
	/** The packs, once their code has loaded and read what was kept: none before. */
	packs: Signal<readonly ProgramPack[]>;
	/** Packs were kept from an earlier visit and have not been read yet. */
	loading: () => boolean;
};

/** Given by the app (`app.tsx`); a component rendered without one sees no packs. */
export const OwnPacksContext = createContext<OwnPacks | undefined>(undefined);

/** The person's own packs and whether they are still on their way; reading the packs follows them as they change. */
export function useOwnPacks(): {
	packs: readonly ProgramPack[];
	loading: boolean;
} {
	const own = useContext(OwnPacksContext);
	return own
		? { packs: own.packs.value, loading: own.loading() }
		: { packs: [], loading: false };
}
