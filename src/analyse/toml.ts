// The TOML parser, behind one module of ours. Two files that are fetched on demand read TOML (a
// Python package's name, in python-module.ts, and the commands of a command line tool, in
// commands.ts), so the parser is a chunk of the build that neither the first file nor the engine
// holds; importing it from here, and only from those two, gives that chunk the name `toml` that its
// size budget uses (left alone it is named after its library's folder).
export { parse as parseToml } from "smol-toml";
