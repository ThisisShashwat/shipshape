// Runs the executable that `build-sea.ts` made for this machine and checks that it works as a
// program, with no Node beside it (the checks are in `smoke.ts`).
//
//   node scripts/smoke-sea.ts      (after `npm run build:cli` and `npm run build:sea`)
import { resolve } from "node:path";
import { seaTarget } from "./sea.ts";
import { smoke } from "./smoke.ts";

const { file } = seaTarget(process.platform, process.arch);
smoke([resolve("dist-cli", file)], "dist-cli/smoke-rows.csv");
console.log(`${file} smoke test ok`);
