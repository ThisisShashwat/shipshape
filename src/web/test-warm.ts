// Run before the tests of a file that may check a project (see vite.config.ts). The first test of
// a worker that checks a project loads the engine: hundreds of modules, about a second on a quiet
// machine and several on a busy one with nothing cached (a fresh copy of the repository). That
// is start-up, not what a test limit or a wait is for, so it is done here, once per worker (the
// load is remembered), with a limit of its own; the tests then need only the time of their own work.
import { beforeAll } from "vitest";
import { loadEngine } from "./engine.ts";

beforeAll(async () => {
	await loadEngine();
}, 60_000);
