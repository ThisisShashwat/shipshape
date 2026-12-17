/**
 * SPDX license ids, by what they let other people do with the code. The guidelines ask only that a
 * license let others view and modify it, so a license is "open" when it does. Ids are compared in
 * lower case. The lists will be incomplete (assumption 9 of docs/ship-requirements.md): an id that
 * is on none of them is reported as unknown, never as a failure.
 */

/** Licenses that allow anyone to view, modify and share the code. */
export const openLicenseIds: readonly string[] = [
	"MIT",
	"MIT-0",
	"Apache-2.0",
	"ISC",
	"0BSD",
	"Zlib",
	"BSL-1.0",
	"Unlicense",
	"CC0-1.0",
	"WTFPL",
	"PostgreSQL",
	"NCSA",
	"AFL-3.0",
	"ECL-2.0",
	"UPL-1.0",
	"BlueOak-1.0.0",
	"Artistic-2.0",
	"MS-PL",
	"MS-RL",
	"X11",
	"Python-2.0",
	"OFL-1.1",
	"MPL-2.0",
	"EPL-1.0",
	"EPL-2.0",
	"EUPL-1.1",
	"EUPL-1.2",
	"OSL-3.0",
	"CDDL-1.0",
	"CDDL-1.1",
	"LPPL-1.3c",
	"CECILL-2.1",
	"Unicode-DFS-2016",
	// Open hardware licenses (the ids are in SPDX's list): GitHub names the CERN ones, and of 3,586
	// KiCad repositories pushed since 2026-01-01, 263 (7 percent) carry one, against 1,186 for MIT.
	"CERN-OHL-P-2.0",
	"CERN-OHL-S-2.0",
	"CERN-OHL-W-2.0",
	"CERN-OHL-1.1",
	"CERN-OHL-1.2",
	"SHL-0.5",
	"SHL-0.51",
	"TAPR-OHL-1.0",
];

/** Families of ids: the BSD, GPL, LGPL and AGPL versions, and the Creative Commons licenses that allow changes. */
export const openLicensePatterns: readonly RegExp[] = [
	/^BSD-\d-Clause(-Clear)?$/i,
	/^(A|L)?GPL-\d\.\d(\+|-only|-or-later)?$/i,
	/^CC-BY(-SA)?-\d\.\d$/i,
];

/** Licenses that forbid sharing a changed version: the no-derivatives Creative Commons licenses. */
export const noDerivativesPatterns: readonly RegExp[] = [
	/^CC-BY(-NC)?-ND-\d\.\d$/i,
];

/** Licenses that forbid commercial use: open to read and change, but not open source by the usual definition. */
export const nonCommercialPatterns: readonly RegExp[] = [
	/^CC-BY-NC(-SA)?-\d\.\d$/i,
	/^PolyForm-(Noncommercial|Strict)-/i,
];
