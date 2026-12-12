// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { copyText, downloadText } from "./share.ts";

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe("copyText", () => {
	it("uses the clipboard when the browser allows it", async () => {
		const writeText = vi.fn().mockResolvedValue(undefined);
		vi.stubGlobal("navigator", { clipboard: { writeText } });
		expect(await copyText("hello")).toBe(true);
		expect(writeText).toHaveBeenCalledWith("hello");
	});

	it("falls back to selecting the text when the clipboard refuses", async () => {
		vi.stubGlobal("navigator", {
			clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
		});
		const copy = vi.fn().mockReturnValue(true);
		document.execCommand = copy;
		expect(await copyText("hello")).toBe(true);
		expect(copy).toHaveBeenCalledWith("copy");
		// The hidden field is gone again.
		expect(document.querySelector("textarea")).toBeNull();
	});

	it("falls back when there is no clipboard at all, and says so when that fails too", async () => {
		vi.stubGlobal("navigator", {});
		document.execCommand = vi.fn().mockReturnValue(false);
		expect(await copyText("hello")).toBe(false);
		document.execCommand = vi.fn().mockImplementation(() => {
			throw new Error("not allowed");
		});
		expect(await copyText("hello")).toBe(false);
		expect(document.querySelector("textarea")).toBeNull();
	});
});

describe("downloadText", () => {
	it("offers the text as a named file through a Blob and cleans up", async () => {
		let blob: Blob | undefined;
		const create = vi.fn((made: Blob) => {
			blob = made;
			return "blob:test";
		});
		const revoke = vi.fn();
		URL.createObjectURL = create;
		URL.revokeObjectURL = revoke;
		const clicked: string[] = [];
		vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
			this: HTMLAnchorElement,
		) {
			clicked.push(`${this.download} ${this.href}`);
		});
		downloadText("report.json", '{"a":1}');
		expect(clicked).toEqual(["report.json blob:test"]);
		expect(await blob?.text()).toBe('{"a":1}');
		expect(blob?.type).toBe("application/json");
		expect(revoke).toHaveBeenCalledWith("blob:test");
		expect(document.querySelector("a[download]")).toBeNull();
	});
});
