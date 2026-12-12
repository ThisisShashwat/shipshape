// The rules of the programs: data the checks do not need, so nothing but `programs.ts` imports this
// file by name. It is loaded with `import()` and ends up in a chunk of its own, beside the engine's.
export { programById, programs } from "../catalogue/programs/index.ts";
