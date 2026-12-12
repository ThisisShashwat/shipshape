// @vitest-environment happy-dom
import { getConfig } from "@testing-library/preact";
import { expect, it } from "vitest";

it("gives a component test a longer wait than the default second, so a busy machine does not make it fail", () => {
	expect(getConfig().asyncUtilTimeout).toBe(5_000);
});
