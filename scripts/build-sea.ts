// Builds the command line tool as an executable for this machine's system, next to the bundle.
//
//   node scripts/build-sea.ts      (after `npm run build:cli`; needs Node 25.5 or later)
//
// Writes `dist-cli/shipshape-<system>-<processor>[.exe]` and its `.sha256`. The release workflow
// runs it on a Windows, a macOS and a Linux machine; `npm run smoke:sea` then tries the result.
import { buildSea } from "./sea.ts";

const built = await buildSea({ folder: "dist-cli", bundle: "shipshape.mjs" });
console.log(`${built.file}\n${built.sum}`);
