// The clients of the code hosts other than GitHub, as one file that the web app fetches only for a
// project on one of them (src/fetch/providers.ts); GitHub's own client stays in the engine. The
// command line bundles it into its one file.
export { forgejoClient } from "./forgejo.ts";
export { gitlabClient } from "./gitlab.ts";
