// Run before every component test (see vite.config.ts). A component test waits for real work: a
// check reads many recorded files, and a queue of three rows does it three times, beside other
// workers. Testing Library's default wait of one second is too short on a busy machine (the first
// test of a worker also loads the engine, about three seconds under load), and a wait that
// succeeds returns at once, so a longer limit costs nothing when all goes well. Five seconds is
// about twice the slowest wait seen on a loaded machine: long enough for a busy one, short enough
// that a hang is reported as a hang and not after a quarter of a minute.
import { cleanup, configure } from "@testing-library/preact";
import { afterEach, vi } from "vitest";

configure({ asyncUtilTimeout: 5_000 });

// Component test files share workers (loading the app and the engine, and a DOM, takes seconds,
// and a fresh worker for each file paid that eleven times), so nothing a test leaves in the page,
// the address or the browser's storage may reach the next one.
afterEach(() => {
	cleanup();
	location.hash = "";
	localStorage.clear();
	sessionStorage.clear();
	document.title = "";
	vi.useRealTimers();
});
