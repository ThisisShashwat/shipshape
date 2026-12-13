// Run before the component tests (see vite.config.ts), after test-warm.ts. The pages other than
// Check are files of their own that a visitor fetches on first opening them (page-modules.ts); a
// test that opens one should wait for its own work and not for that first load, so they are all
// loaded here, once per worker (the load is remembered).
import { beforeAll } from "vitest";
import { loadPages } from "./page-modules.ts";

beforeAll(async () => {
	await loadPages();
}, 60_000);
