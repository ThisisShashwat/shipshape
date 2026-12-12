/**
 * Words in a README that say running the project needs more than a double click, beyond what the
 * release files show (an installer, a mobile package, a ROM): jailbreaking a device, custom
 * firmware, extra software from someone else. Matched as whole words after lower-casing.
 */
export const installTriggerWords: readonly string[] = [
	"jailbreak",
	"jailbroken",
	"custom firmware",
	"third party software",
];

/** The project types for which special install steps are required; for a desktop app they are only suggested. */
export const installStepsRequiredFor = [
	"game-download",
	"game-platform",
	"low-level",
] as const;
