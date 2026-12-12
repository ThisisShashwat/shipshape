import { describe, expect, it } from "vitest";
import { exportedNames, namesIn } from "./exported-names.ts";

describe("exportedNames, JavaScript and TypeScript", () => {
	const names = (text: string) => exportedNames("src/index.ts", text);

	it("reads declarations of every kind, and default declarations with a name", () => {
		expect(
			names(
				[
					"export function a() {}",
					"export async function b() {}",
					"export class C {}",
					"export const d = 1;",
					"export let e;",
					"export interface F {}",
					"export type G = string;",
					"export enum H {}",
					"export declare function i(): void;",
					"export default function j() {}",
					"export abstract class K {}",
				].join("\n"),
			),
		).toEqual(["a", "b", "C", "d", "e", "F", "G", "H", "i", "j", "K"]);
	});

	it("reads export lists, renames and type exports, without default", () => {
		expect(
			names(
				"export { a, b as c, type D, default as e, default };\nexport type { F };",
			),
		).toEqual(["a", "c", "D", "e", "F"]);
	});

	it("reads CommonJS exports", () => {
		expect(
			names(
				"exports.a = 1;\nmodule.exports.b = 2;\nmodule.exports = { c, d: x, e };",
			),
		).toEqual(["a", "b", "c", "d", "e"]);
	});

	it("ignores comments and names once", () => {
		expect(
			names(
				"// export function hidden() {}\n/* export const also = 1 */\nexport const a = 1;\nexport { a };",
			),
		).toEqual(["a"]);
	});

	it("finds none in a file with no named exports", () => {
		expect(
			names("export * from './x';\nexport default {};\nconst a = 1;"),
		).toEqual([]);
	});
});

describe("exportedNames, Python", () => {
	const names = (text: string) => exportedNames("pkg/__init__.py", text);

	it("takes __all__ when there is one", () => {
		expect(
			names('__all__ = ["a", \'b\']\n__all__ += ["c"]\ndef hidden(): pass\n'),
		).toEqual(["a", "b", "c"]);
	});

	it("takes public functions, classes and relative imports when there is no __all__", () => {
		expect(
			names(
				[
					"from .core import run, Config as Settings",
					"from ._private import _secret",
					"from .more import (",
					"    first,",
					"    second,",
					")",
					"import os",
					"def helper(): pass",
					"async def fetch(): pass",
					"class Client: pass",
					"def _internal(): pass",
					"    def nested(): pass",
				].join("\n"),
			),
		).toEqual([
			"helper",
			"fetch",
			"Client",
			"run",
			"Settings",
			"first",
			"second",
		]);
	});
});

describe("exportedNames, Rust and other files", () => {
	it("reads public items and re-exports, not private or crate-visible ones", () => {
		expect(
			exportedNames(
				"src/lib.rs",
				[
					"pub fn run() {}",
					"pub struct Config;",
					"pub async fn fetch() {}",
					"pub(crate) fn hidden() {}",
					"fn private() {}",
					"pub enum Kind {}",
					"pub trait Tool {}",
					"pub use crate::core::{Parser, Builder as B};",
					"pub use other::Thing;",
					"pub use everything::*;",
					"// pub fn commented() {}",
				].join("\n"),
			),
		).toEqual([
			"run",
			"Config",
			"fetch",
			"Kind",
			"Tool",
			"Parser",
			"B",
			"Thing",
		]);
	});

	it("gives nothing for a file type it does not read", () => {
		expect(exportedNames("README.md", "export function a() {}")).toEqual([]);
		expect(exportedNames("main.go", "func Run() {}")).toEqual([]);
	});
});

describe("namesIn", () => {
	it("finds the names a text mentions as whole identifiers, with the case kept", () => {
		expect(
			namesIn(
				["run", "Run", "runAll", "$el"],
				"Call `run()` then runAll; use $el.",
			),
		).toEqual(["run", "runAll", "$el"]);
	});

	it("does not find a name inside a longer word", () => {
		expect(namesIn(["run"], "running, rerun and run_all")).toEqual([]);
	});
});
