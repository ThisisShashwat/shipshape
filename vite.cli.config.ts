import { defineConfig } from "vite";
import { smallEntityTable } from "./vite.config.ts";

// One self-contained file for Node: every dependency is bundled in. The checks of each kind of
// project are fetched by `import()` in the web app (src/checks/types/index.ts); here they are
// folded into the file, so the command line never fetches anything but the sites it checks. It
// reads the same short table of HTML names as the web app does (vite.config.ts).
export default defineConfig({
	plugins: [smallEntityTable()],
	build: {
		ssr: "src/cli/main.ts",
		target: "node22",
		outDir: "dist-cli",
		rollupOptions: {
			output: {
				entryFileNames: "shipshape.mjs",
				banner: "#!/usr/bin/env node",
				codeSplitting: false,
			},
		},
	},
	ssr: { noExternal: true },
});
