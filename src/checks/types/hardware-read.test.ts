// Synthetic: the facts are made by hand.
import { describe, expect, it } from "vitest";
import { readHardware } from "./hardware-read.ts";
import { hardwareFactsOf } from "./test-hardware.ts";

describe("readHardware", () => {
	it("reads the same facts once: thirteen rules, and a report rebuilt after every answer, share it", () => {
		const facts = hardwareFactsOf({
			paths: ["bom.csv"],
			texts: { "bom.csv": "Part\nESP32-S3\n" },
		});
		const first = readHardware(facts);
		expect(readHardware(facts)).toBe(first);
		expect("read" in first && first.read.boms).toHaveLength(1);
	});

	it("reads other facts again", () => {
		const one = readHardware(hardwareFactsOf({ paths: ["bom.csv"] }));
		const other = readHardware(hardwareFactsOf({ paths: ["bom.csv"] }));
		expect(other).not.toBe(one);
	});

	it("keeps a reason to stop as well", () => {
		const facts = hardwareFactsOf({
			more: {
				tree: {
					ok: false,
					why: { reason: "timeout" },
					source: { label: "t", url: "u", readAt: "" },
				},
			},
		});
		expect(readHardware(facts)).toBe(readHardware(facts));
		expect(readHardware(facts)).toMatchObject({
			stop: { kind: "unavailable" },
		});
	});
});
