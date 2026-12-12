// Run before every component test (see vite.config.ts). A component test waits for real work: a
// check reads many recorded files, and a queue of three rows does it three times, beside other
// workers. Testing Library's default wait of one second is too short on a busy machine, and a wait
// that succeeds returns at once, so a longer limit costs nothing when all goes well.
import { configure } from "@testing-library/preact";

configure({ asyncUtilTimeout: 15_000 });
