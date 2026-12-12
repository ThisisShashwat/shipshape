// Synthetic: every bill of materials here is written by hand, one per language, each the twin of the
// English one (a name, a quantity, a price and a link for two parts).
import { describe, expect, it } from "vitest";
import {
	type BomLanguage,
	bomColumnKinds,
	bomColumnWords,
	bomHeadingExclusions,
	bomHeadings,
	bomLanguageNames,
	bomNameColumnExamples,
	genericParts,
	vagueModifiers,
} from "../catalogue/bom-words.ts";
import { bomInReadme, isGenericPart, parseBomFile } from "./bom.ts";
import { normalise } from "./words.ts";

const english = [
	"Item,Qty,Price,Link",
	"Seeed Studio XIAO RP2040,1,5.40,https://www.seeedstudio.com/x",
	"10k resistor 0805,4,0.02,https://lcsc.com/y",
].join("\n");

const partsOf = (second: string) => ["Seeed Studio XIAO RP2040", second];

type Case = {
	language: BomLanguage;
	header: string[];
	second: string;
	delimiter?: string;
};

const cases: Case[] = [
	{
		language: "es",
		header: ["Componente", "Cantidad", "Precio", "Enlace"],
		second: "Resistencia 10k 0805",
	},
	{
		language: "pt",
		header: ["Componente", "Quantidade", "Preço", "Fornecedor"],
		second: "Resistor 10k 0805",
	},
	{
		language: "fr",
		header: ["Désignation", "Quantité", "Prix", "Lien"],
		second: "Résistance 10k 0805",
	},
	{
		language: "de",
		header: ["Bauteil", "Menge", "Einzelpreis", "Händler"],
		second: "Widerstand 10k 0805",
		delimiter: ";",
	},
	{
		language: "it",
		header: ["Componente", "Quantità", "Prezzo", "Collegamento"],
		second: "Resistenza 10k 0805",
	},
];

function csvOf({ header, second, delimiter = "," }: Case): string {
	const [first, other] = partsOf(second);
	return [
		header.join(delimiter),
		[first, "1", "5.40", "https://www.seeedstudio.com/x"].join(delimiter),
		[other, "4", "0.02", "https://lcsc.com/y"].join(delimiter),
	].join("\n");
}

describe("a bill of materials in another language is read like its English twin", () => {
	const twin = parseBomFile("bom.csv", english);

	it("the English twin has two parts and every detail (the case the others are measured against)", () => {
		expect(twin?.nameColumn).toBe(true);
		expect(twin?.entries).toHaveLength(2);
		expect(twin?.details).toEqual({ quantity: true, price: true, link: true });
	});

	it.each(cases)("$language: $header", (one) => {
		const bom = parseBomFile("bom.csv", csvOf(one));
		expect(bom?.nameColumn).toBe(true);
		expect(bom?.entries.map((entry) => entry.label)).toEqual(
			partsOf(one.second),
		);
		expect(bom?.details).toEqual(twin?.details);
	});

	it.each([
		["es", "Descripcion,Cant.,Coste,Tienda"],
		["pt", "Descricao,Qtd,Preco,Loja"],
		["fr", "Designation,Qte,Cout,Fournisseur"],
		["de", "Bezeichnung,Anzahl,Preis,Lieferant"],
		["it", "Descrizione,Quantita,Costo,Fornitore"],
	])("%s: a header written without its accents is read too", (_, header) => {
		const bom = parseBomFile(
			"bom.csv",
			`${header}\nESP32-S3,1,4,https://x.y\n`,
		);
		expect(bom?.nameColumn).toBe(true);
		expect(bom?.entries).toEqual([{ label: "ESP32-S3", names: ["ESP32-S3"] }]);
		expect(bom?.details).toEqual({ quantity: true, price: true, link: true });
	});

	it("a Portuguese 'valor' is the value of a part, and 'valor unitário' is a price", () => {
		const bom = parseBomFile(
			"bom.csv",
			"Valor,Valor unitário,Qtd\nResistor 10k,0.02,4\n",
		);
		expect(bom?.entries).toEqual([
			{ label: "Resistor 10k", names: ["Resistor 10k"] },
		]);
		expect(bom?.details).toEqual({ quantity: true, price: true, link: false });
	});

	it("a Spanish 'nombre' is a name, not the French count", () => {
		const bom = parseBomFile("bom.csv", "Nombre,Cantidad\nESP32-S3,1\n");
		expect(bom?.entries).toHaveLength(1);
		expect(bom?.details).toEqual({ quantity: true, price: false, link: false });
	});

	it("a table that names no part in any language still cannot be read", () => {
		expect(
			parseBomFile("bom.csv", "Ref,Huella,Posición\nR1,0805,x\n"),
		).toMatchObject({ nameColumn: false, entries: [] });
	});
});

describe("a README section in another language is a bill of materials", () => {
	const table = (name: string) =>
		`| ${name} | Qty |\n| --- | --- |\n| ESP32-S3 | 1 |\n`;

	it.each([
		["es", "Lista de materiales", "Componente"],
		["es", "Piezas", "Pieza"],
		["pt", "Lista de materiais", "Componente"],
		["pt", "Peças", "Peça"],
		["fr", "Nomenclature", "Désignation"],
		["fr", "Liste des composants", "Composant"],
		["de", "Stückliste", "Bauteil"],
		["de", "Bauteile", "Bezeichnung"],
		["it", "Distinta base", "Componente"],
		["it", "Lista dei componenti", "Descrizione"],
	])("%s: '## %s'", (_, heading, column) => {
		const found = bomInReadme(`# Project\n\n## ${heading}\n\n${table(column)}`);
		expect(found?.heading).toBe(heading);
		expect(found?.bom?.entries).toEqual([
			{ label: "ESP32-S3", names: ["ESP32-S3"] },
		]);
	});

	it.each([
		"Piezas impresas",
		"Peças impressas",
		"Pièces imprimées",
		"Gedruckte Teile",
		"Parti stampate",
	])("'## %s' lists parts to print, not parts to buy", (heading) => {
		expect(bomInReadme(`## ${heading}\n\n${table("Name")}`)).toBeUndefined();
	});
});

describe("a vague entry in another language is vague", () => {
	it.each([
		[
			"es",
			[
				"Microcontrolador",
				"Pantalla pequeña",
				"4 resistencias",
				"LEDs rojos",
				"Placa",
			],
		],
		[
			"pt",
			["Microcontrolador", "Sensor pequeno", "Botões", "Fios", "2 pilhas"],
		],
		[
			"fr",
			["Microcontrôleur", "Petit écran", "Résistances", "Boutons", "Carte"],
		],
		[
			"de",
			[
				"Mikrocontroller",
				"Kleiner Taster",
				"Widerstände",
				"LED rot",
				"Kleine Platine",
			],
		],
		[
			"it",
			[
				"Microcontrollore",
				"Piccolo display",
				"Resistori",
				"Scheda",
				"Pulsanti",
			],
		],
	] as const)("%s: %j", (_, names) => {
		for (const name of names) {
			expect(isGenericPart(name), name).toBe(true);
		}
	});

	it.each([
		[
			"es",
			[
				"Placa Arduino Nano",
				"Resistencia 10k 0805",
				"Seeed Studio XIAO RP2040",
			],
		],
		["pt", ["Placa Arduino Nano", "Resistor 10k", "Interruptor Cherry MX"]],
		["fr", ["Carte Arduino Nano", "Résistance 10k", "Écran OLED SSD1306"]],
		["de", ["Platine Arduino Nano", "Widerstand 10k", "Taster Alps SKQG"]],
		["it", ["Scheda Arduino Nano", "Resistenza 10k", "Display OLED SSD1306"]],
	] as const)(
		"%s: a brand, a model or a value makes %j specific",
		(_, names) => {
			for (const name of names) {
				expect(isGenericPart(name), name).toBe(false);
			}
		},
	);
});

describe("the word lists of a bill of materials", () => {
	const words = [
		...bomHeadings,
		...bomHeadingExclusions,
		...Object.values(bomColumnWords).flat(),
		...genericParts,
		...vagueModifiers,
	];

	it("are written normalised, so the matchers find them", () => {
		const unnormalised = words.filter((word) => normalise(word) !== word);
		expect(unnormalised).toEqual([]);
	});

	it("give no word to two kinds of column, which would make one of them unreachable", () => {
		const kindOf = new Map<string, string>();
		for (const kind of bomColumnKinds) {
			for (const word of bomColumnWords[kind]) {
				const other = kindOf.get(word);
				expect(
					other === undefined || other === kind,
					`'${word}' is both ${other} and ${kind}`,
				).toBe(true);
				kindOf.set(word, kind);
			}
		}
	});

	it("name a part in every language that the message about a table with no name column quotes", () => {
		for (const language of Object.keys(bomLanguageNames) as BomLanguage[]) {
			const examples = bomNameColumnExamples[language];
			expect(examples.length, language).toBeGreaterThan(3);
			for (const example of examples) {
				expect(
					bomColumnWords.name,
					`${bomLanguageNames[language]} '${example}'`,
				).toContain(normalise(example));
			}
		}
	});
});
