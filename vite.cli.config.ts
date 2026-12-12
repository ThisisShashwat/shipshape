import { defineConfig } from "vite";

// One self-contained file for Node: every dependency is bundled in.
export default defineConfig({
	build: {
		ssr: "src/cli/main.ts",
		target: "node22",
		outDir: "dist-cli",
		rollupOptions: {
			output: {
				entryFileNames: "shipshape.mjs",
				banner: "#!/usr/bin/env node",
			},
		},
	},
	ssr: { noExternal: true },
});
