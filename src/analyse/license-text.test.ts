import { describe, expect, it } from "vitest";
import { firstLines, readLicenseText } from "./license-text.ts";

// Synthetic texts: the MIT text is the standard published one, the rest are written for these tests.
const mit = `MIT License

Copyright (c) 2025 Someone. All rights reserved.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.`;

const bsd = `Copyright (c) 2025, Someone
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:`;

describe("readLicenseText", () => {
	it.each([
		[
			"the MIT text, though its copyright line says all rights reserved",
			mit,
			"permission is hereby granted",
		],
		[
			"a BSD style text",
			bsd,
			"redistribution and use in source and binary forms",
		],
		[
			"a plain custom grant",
			"You are free to use, copy, modify and share this code.",
			"you are free to use copy modify",
		],
		[
			"a grant with words in between",
			"Anyone may use this code and also freely change it as they like.",
			"anyone may use this code and also freely change",
		],
		[
			"a public domain notice",
			"This work is dedicated to the public domain.",
			"dedicated to the public domain",
		],
		[
			"a licensed-under line",
			"Licensed under the Apache License, with changes listed below.",
			"licensed under the apache license",
		],
	])("reads %s as open", (_name, text, phrase) => {
		expect(readLicenseText(text)).toEqual({ kind: "open", phrase });
	});

	// The notices a Creative Commons license chooser hands out: a hardware repository often holds
	// only this line, which a host cannot name a license from (it names them from the legal text).
	it.each([
		[
			"a CC BY-SA short notice",
			"This work is licensed under CC BY-SA 4.0",
			"cc by sa 4 0",
		],
		[
			"the deed's sentence for attribution and sharealike",
			"This work is licensed under a Creative Commons Attribution-ShareAlike 3.0 Unported License.",
			"creative commons attribution sharealike 3 0",
		],
		[
			"the deed's sentence for attribution",
			"This work is licensed under a Creative Commons Attribution 4.0 International License.",
			"creative commons attribution 4 0",
		],
		["an SPDX id written CC-BY-4.0", "License: CC-BY-4.0", "cc by 4 0"],
		["a CC0 short notice", "Licensed under CC0 1.0.", "cc0"],
	])("reads %s as open", (_name, text, phrase) => {
		expect(readLicenseText(text)).toEqual({ kind: "open", phrase });
	});

	it.each([
		[
			"CC BY-NC-SA 4.0 as a short notice",
			"This work is licensed under CC BY-NC-SA 4.0",
			"cc by nc",
		],
		[
			"CC BY-NC 4.0 as a short notice",
			"Licensed under CC BY-NC 4.0.",
			"cc by nc",
		],
		[
			"the deed's sentence for attribution, non-commercial and sharealike",
			"This work is licensed under a Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License.",
			"noncommercial",
		],
	])("reads %s as non-commercial, never as open", (_name, text, phrase) => {
		expect(readLicenseText(text)).toEqual({ kind: "non-commercial", phrase });
	});

	it.each([
		[
			"CC BY-ND 4.0 as a short notice",
			"This work is licensed under CC BY-ND 4.0",
			"cc by nd",
		],
		[
			"CC BY-NC-ND 4.0 as a short notice, the stricter of the two",
			"This work is licensed under CC BY-NC-ND 4.0",
			"cc by nc nd",
		],
		[
			"the deed's sentence for attribution and no derivatives",
			"This work is licensed under a Creative Commons Attribution-NoDerivatives 4.0 International License.",
			"noderivatives",
		],
	])("reads %s as a ban on changes", (_name, text, phrase) => {
		expect(readLicenseText(text)).toEqual({ kind: "no-derivatives", phrase });
	});

	it.each([
		[
			"a copyright line with all rights reserved",
			"Copyright (c) 2025 Someone. All rights reserved.",
		],
		["all rights reserved, in capitals, on its own", "ALL RIGHTS RESERVED"],
	])("reads %s as all rights reserved", (_name, text) => {
		expect(readLicenseText(text)).toEqual({
			kind: "all-rights-reserved",
			phrase: "all rights reserved",
		});
	});

	it("does not trust all rights reserved in a text that was cut short", () => {
		expect(
			readLicenseText("Copyright (c) 2025 Someone. All rights reserved.", true),
		).toEqual({ kind: "unclear" });
	});

	it.each([
		["no derivatives", "You can read the code. No derivatives."],
		[
			"do not modify",
			"You may use this code for learning, but do not modify it.",
		],
		["must not be changed", "The code must not be changed or republished."],
	])("reads %s as a ban on changes", (_name, text) => {
		expect(readLicenseText(text).kind).toBe("no-derivatives");
	});

	it.each([
		["a non-commercial text", "Do not use this for commercial purposes."],
		[
			"noncommercial written as one word",
			"Noncommercial use only. All rights reserved.",
		],
		["no commercial use", "No commercial use of this code."],
	])("reads %s as non-commercial", (_name, text) => {
		expect(readLicenseText(text).kind).toBe("non-commercial");
	});

	it.each([
		"This license does not prohibit commercial use.",
		"Nothing here will restrict commercial use of the code, and you may modify it.",
	])("does not read %s as a ban on commercial use", (text) => {
		expect(readLicenseText(text).kind).not.toBe("non-commercial");
	});

	it.each([
		[
			"the Unlicense",
			"This is free and unencumbered software released into the public domain.\n\nAnyone is free to copy, modify, publish, use, compile, sell, or distribute this software, either in source code form or as a compiled binary, for any purpose, commercial or non-commercial, and by any means.",
		],
		[
			"commercial or non-commercial in a custom grant",
			"You may use and modify this code for any purpose, commercial or non-commercial.",
		],
		[
			"non-commercial or commercial, the other way round",
			"You may use and modify this code for non-commercial or commercial purposes.",
		],
		[
			"commercial and non-commercial",
			"You may modify this for both commercial and non-commercial projects.",
		],
	])(
		"reads %s as open, since a grant of both uses is no ban",
		(_name, text) => {
			expect(readLicenseText(text).kind).toBe("open");
		},
	);

	it("reads the Apache text as open: its NOTICE file 'does not modify the License', which says nothing of the code", () => {
		const apache = `Apache License
Version 2.0, January 2004

(d) If the Work includes a "NOTICE" text file as part of its distribution, then any Derivative Works that You distribute must include a readable copy of the attribution notices. The contents of the NOTICE file are for informational purposes only and do not modify the License. You may add Your own attribution notices.

Licensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with the License.`;
		expect(readLicenseText(apache)).toEqual({
			kind: "open",
			phrase: "licensed under the apache license",
		});
	});

	it("reads the GNU GPL version 2 as open: its 'noncommercial distribution' is one way of offering the source", () => {
		const gpl = `GNU GENERAL PUBLIC LICENSE Version 2, June 1991

To protect your rights, you must make sure that you can change the software or use pieces of it in new free programs.

c) Accompany it with the information you received as to the offer to distribute corresponding source code. (This alternative is allowed only for noncommercial distribution and only if you received the program in object code or executable form with such an offer, in accord with Subsection b above.)`;
		expect(readLicenseText(gpl).kind).toBe("open");
	});

	it("does not read the Business Source License's 'not to modify this License' as a ban on changing the code", () => {
		const bsl =
			"Licensor hereby grants you the right to copy and make non-production use of the Licensed Work. Covenants of Licensor: 1. To specify as the Change License the GPL. 2. Not to modify this License in any other way.";
		expect(readLicenseText(bsl).kind).not.toBe("no-derivatives");
	});

	it.each([
		"This code is for reading only. Do not modify it.",
		"The code may not be modified or the license text changed.",
	])("still reads %s as a ban on changes", (text) => {
		expect(readLicenseText(text).kind).toBe("no-derivatives");
	});

	it("reads a grant limited to non-commercial use as non-commercial", () => {
		expect(
			readLicenseText(
				"You may use, copy and modify this code for non-commercial use only.",
			),
		).toEqual({ kind: "non-commercial", phrase: "non commercial" });
	});

	it("leaves a text that grants and forbids changes to the reader", () => {
		expect(
			readLicenseText(
				"Permission is hereby granted to use this code. You may not modify it.",
			),
		).toEqual({ kind: "unclear" });
	});

	it.each([
		[
			"a text with no phrase of either kind",
			"This code was made for fun. Please credit me.",
		],
		[
			"a grant to use alone, which does not allow changes",
			"You may use this code in your own projects.",
		],
		["an empty file", ""],
	])("leaves %s to the reader", (_name, text) => {
		expect(readLicenseText(text)).toEqual({ kind: "unclear" });
	});
});

describe("firstLines", () => {
	it("joins the first non-empty lines and skips blank ones", () => {
		expect(
			firstLines("\n\nMIT License\n\n  Copyright (c) 2025\r\nLine three\n"),
		).toBe("MIT License / Copyright (c) 2025 / Line three");
	});

	it("keeps only the number of lines asked for", () => {
		expect(firstLines("a\nb\nc\nd\ne", 2)).toBe("a / b");
	});

	it("cuts a long line and says so", () => {
		const cut = firstLines("x".repeat(500), 4, 20);
		expect(cut).toBe(`${"x".repeat(20)}…`);
	});

	it("gives an empty text for an empty file", () => {
		expect(firstLines("")).toBe("");
	});
});
