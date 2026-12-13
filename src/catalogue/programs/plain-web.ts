// The package names of the web frameworks, CSS libraries and bundlers that programs for plain pages
// rule out. The lists are common names, not every one there is: a program's page names the groups.

export const frameworks = [
	"react",
	"react-dom",
	"preact",
	"vue",
	"svelte",
	"solid-js",
	"@angular/core",
	"next",
	"nuxt",
	"astro",
];

export const cssLibraries = [
	"tailwindcss",
	"@tailwindcss/*",
	"bootstrap",
	"bulma",
];

export const buildTools = [
	"vite",
	"webpack",
	"rollup",
	"parcel",
	"esbuild",
	"gulp",
	"grunt",
];
