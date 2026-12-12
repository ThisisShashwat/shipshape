import type { Check } from "../context.ts";
import { hardwareBomChecks } from "./hardware-bom.ts";
import { hardwareBuildChecks } from "./hardware-build.ts";
import { hardwarePartsChecks } from "./hardware-parts.ts";
import { hardwarePcbChecks } from "./hardware-pcb.ts";

/** The checks of the hardware rules: the bill of materials, the circuit board files, the models and the build notes. */
export const hardwareChecks: Record<string, Check> = {
	...hardwareBomChecks,
	...hardwareBuildChecks,
	...hardwarePartsChecks,
	...hardwarePcbChecks,
};
