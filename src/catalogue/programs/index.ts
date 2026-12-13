import type { ProgramPack } from "../../model/program.ts";
import { boba } from "./boba.ts";
import { fabricate } from "./fabricate.ts";
import { flavorless } from "./flavorless.ts";
import { hackcraft } from "./hackcraft.ts";
import { horizons } from "./horizons.ts";
import { macondo } from "./macondo.ts";
import { polygon } from "./polygon.ts";
import { spud } from "./spud.ts";
import { swirl } from "./swirl.ts";
import { twisted } from "./twisted.ts";

/** Every program shipshape has a pack for, in the order `shipshape programs` lists them. */
export const programs: readonly ProgramPack[] = [
	boba,
	fabricate,
	flavorless,
	hackcraft,
	horizons,
	macondo,
	polygon,
	spud,
	swirl,
	twisted,
];

export const programById: ReadonlyMap<string, ProgramPack> = new Map(
	programs.map((pack) => [pack.id, pack]),
);
