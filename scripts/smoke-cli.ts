// Runs the built command line bundle, `dist-cli/shipshape.mjs`, and checks that it works as a
// program (the checks are in `smoke.ts`).
//
//   node scripts/smoke-cli.ts      (after `npm run build:cli`; `npm test` does both)
import { smoke } from "./smoke.ts";

smoke([process.execPath, "dist-cli/shipshape.mjs"], "dist-cli/smoke-rows.csv");
console.log("cli smoke test ok");
