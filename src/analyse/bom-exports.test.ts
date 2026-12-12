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

	it("does not take a Footprint or Designator column for the name of a part", () => {
		const bom = parseBomFile(
			"bom.csv",
			"Designator,Footprint,Quantity\nU1,QFN-56,1\n",
		);
		expect(bom?.nameColumn).toBe(false);
	});
});
