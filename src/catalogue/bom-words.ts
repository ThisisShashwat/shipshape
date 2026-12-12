/**
 * What a bill of materials looks like: the headings that introduce one in a README, the column
 * names of its table, and the words that make an entry too vague to buy ("microcontroller").
 * Lists of whole words, written normalised (lower case, letters and digits only). They grow when a
 * reviewer meets a BOM that is read wrongly.
 */

/** Headings of a README section that holds a bill of materials. */
export const bomHeadings: readonly string[] = [
	"bom",
	"bill of materials",
	"bill of material",
	"parts",
	"parts list",
	"list of parts",
	"components",
	"component list",
	"list of components",
];

/** A heading with one of these words lists printed or modelled parts, not what to buy. */
export const bomHeadingExclusions: readonly string[] = [
	"printed",
	"print",
	"3d",
	"models",
	"stl",
];

/** What a column of a BOM table holds. The first kind whose words the header contains wins, in this order. */
export const bomColumnKinds = ["link", "price", "quantity", "name"] as const;
export type BomColumn = (typeof bomColumnKinds)[number];

export const bomColumnWords: Readonly<Record<BomColumn, readonly string[]>> = {
	link: [
		"link",
		"url",
		"supplier",
		"vendor",
		"source",
		"buy",
		"store",
		"shop",
		"purchase",
		"order",
	],
	price: ["price", "cost", "usd", "eur", "inr", "gbp"],
	quantity: ["quantity", "qty", "count", "pcs", "units", "amount"],
	name: [
		"name",
		"item",
		"part",
		"parts",
		"component",
		"components",
		"description",
		"value",
		"mpn",
		"product",
		// What KiCad's own export calls the value of a part, and what JLCPCB's BOM template calls it.
		"designation",
		"comment",
	],
};

/**
 * Words that name a kind of part and nothing more. An entry made only of these (and `vagueModifiers`)
 * has no brand, model or value, so no one could buy it: "Microcontroller", "small display", "LEDs".
 */
export const genericParts: readonly string[] = [
	"microcontroller",
	"mcu",
	"controller",
	"board",
	"pcb",
	"sensor",
	"display",
	"screen",
	"oled",
	"lcd",
	"battery",
	"cell",
	"switch",
	"button",
	"connector",
	"chip",
	"ic",
	"motor",
	"servo",
	"speaker",
	"buzzer",
	"microphone",
	"led",
	"diode",
	"resistor",
	"capacitor",
	"transistor",
	"regulator",
	"relay",
	"fuse",
	"crystal",
	"oscillator",
	"potentiometer",
	"encoder",
	"knob",
	"module",
	"camera",
	"antenna",
	"charger",
	"jack",
	"socket",
	"header",
	"pin",
	"wire",
	"cable",
	"jumper",
	"screw",
	"nut",
	"bolt",
	"standoff",
	"spacer",
	"magnet",
	"spring",
	"case",
	"enclosure",
	"keycap",
	"keyswitch",
	"key",
	"usb",
	"power",
	"supply",
	"adapter",
	"and",
	"or",
	"of",
	"for",
	"the",
	"a",
	"an",
	"x",
	"pcs",
	"pieces",
];

/**
 * Names of a part the maker makes from the repository's own files and does not buy: the board
 * fabricated from the project's PCB files, listed on its own line. It has no brand or model to name,
 * so a line that is only one of these is not too vague ("Microcontroller PCB" still is).
 */
export const ownPartNames: readonly string[] = ["pcb", "printed circuit board"];

/** Words that describe a part without naming it. */
export const vagueModifiers: readonly string[] = [
	"small",
	"large",
	"big",
	"tiny",
	"mini",
	"micro",
	"standard",
	"basic",
	"simple",
	"cheap",
	"generic",
	"red",
	"green",
	"blue",
	"yellow",
	"white",
	"black",
	"rgb",
	"type",
	"c",
	"male",
	"female",
	"mechanical",
	"tactile",
	"push",
	"slide",
	"toggle",
	"rotary",
	"dc",
	"stepper",
	"smd",
];
