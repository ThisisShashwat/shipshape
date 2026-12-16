// Synthetic: the bills of materials here are written by hand in the shape of what an EDA tool exports.
import { describe, expect, it } from "vitest";
import { parseBomFile } from "./bom.ts";

describe("a bill of materials exported by an EDA tool", () => {
	it("reads KiCad's export, which names the part in a Designation column and the reference in a Designator column", () => {
		const csv = [
			'"Id";"Designator";"Footprint";"Quantity";"Designation";"Supplier and ref";',
			'1;"SW1, SW2";"SW_Cherry_MX_1.00u_PCB";2;"SW_Push";;;',
			'2;"U1";"XIAO-Generic-Hybrid-14P-2.54-21X17.8MM";1;"MODULE-SEEEDUINO-XIAO";;;',
		].join("\n");
		const bom = parseBomFile("bom.csv", csv);
		expect(bom).toMatchObject({
			format: "table",
			nameColumn: true,
			details: { quantity: true, price: false, link: true },
		});
		expect(bom?.entries.map((entry) => entry.label)).toEqual([
			"SW_Push",
			"MODULE-SEEEDUINO-XIAO",
		]);
	});

	it("reads JLCPCB's template, which names the part in a Comment column", () => {
		const csv = [
			"Comment,Designator,Footprint,LCSC Part #",
			"10uF,C1,C_0805,C15850",
			"RP2040,U1,QFN-56,C2040",
		].join("\n");
		const bom = parseBomFile("bom.csv", csv);
		expect(bom?.nameColumn).toBe(true);
		expect(bom?.entries.map((entry) => entry.label)).toEqual([
			// The supplier's part number is a name column too (it has "part" in its title), which only helps.
			"10uF / C15850",
			"RP2040 / C2040",
		]);
	});

	it.each([
		// The shape of three real ones: JLCPCB's template, a keyboard's `LCSC` column, KiCad's JLCPCB plugin.
		["Comment,Designator,Footprint,LCSC Part #"],
		["Comment,Designator,Footprint,LCSC"],
		["Designator,Value,Footprint,LCSC Part Number"],
	])(
		"takes a shop's own column and a list of designators for a quantity and a place to buy (%s)",
		(header) => {
			const bom = parseBomFile(
				"bom.csv",
				`${header}\n10uF,"C1,C2",C_0805,C15850\n`,
			);
			expect(bom?.details).toEqual({
				quantity: true,
				price: false,
				link: true,
			});
		},
	);

	it("still asks for both when a table names neither a shop nor a designator", () => {
		const bom = parseBomFile(
			"bom.csv",
			"Name,Footprint,Notes\n10uF,C_0805,from a drawer\n",
		);
		expect(bom?.details).toEqual({
			quantity: false,
			price: false,
			link: false,
		});
	});

	it("does not take a Footprint or Designator column for the name of a part", () => {
		const bom = parseBomFile(
			"bom.csv",
			"Designator,Footprint,Quantity\nU1,QFN-56,1\n",
		);
		expect(bom?.nameColumn).toBe(false);
	});
});
