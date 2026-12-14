// The code of the pages other than Check, each a file of its own that is fetched when its route is
// first opened (see components/when-loaded.tsx). Most visitors only check a project, and the first
// file has a budget (bundle-budget.json), so nothing here is imported by name anywhere else: a
// static import of a page, or of what only a page uses, would put it back in the first file.
import { onceLoaded } from "../model/once-loaded.ts";

export const queuePage = onceLoaded(() => import("./pages/queue.tsx"));
export const rulesPage = onceLoaded(() => import("./pages/rules.tsx"));
export const packsPage = onceLoaded(() => import("./pages/packs.tsx"));
export const settingsPage = onceLoaded(() => import("./pages/settings.tsx"));
/** Not a page: the comparison a re-checked project shows, which only a second check of a project needs. */
export const sinceChecks = onceLoaded(
	() => import("./components/since-checks.tsx"),
);

/** Fetch every page now. Tests use it, so that a page opens at once and a test waits only for its own work. */
export function loadPages(): Promise<unknown> {
	return Promise.all([
		queuePage.load(),
		rulesPage.load(),
		packsPage.load(),
		settingsPage.load(),
		sinceChecks.load(),
	]);
}
