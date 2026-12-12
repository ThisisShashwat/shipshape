/**
 * Release files that a program emulating a computer can start: disk and boot images, a
 * firmware or system image. `.bin` and `.elf` are here though other things are named so too: for a
 * low-level project they are the built system, and a person judges the rest.
 */
export const emulatorImageExtensions: readonly string[] = [
	"iso",
	"img",
	"bin",
	"elf",
	"qcow2",
	"vhd",
	"vhdx",
	"vmdk",
	"rom",
	"hdd",
	"flp",
];

/**
 * Programs that run a built system image in a window on an ordinary computer. A README line that
 * starts with one is an emulator command (`qemu` also starts `qemu-system-x86_64`).
 */
export const emulatorPrograms: readonly string[] = [
	"qemu",
	"bochs",
	"v86",
	"utm",
	"dosbox",
	"virtualbox",
	"vboxmanage",
	"vmrun",
];
