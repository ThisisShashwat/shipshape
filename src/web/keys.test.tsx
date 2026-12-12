// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { isTyping, shortcutOf, useShortcuts } from "./keys.ts";

afterEach(cleanup);

function press(target: Element, init: KeyboardEventInit): KeyboardEvent {
	const event = new KeyboardEvent("keydown", { bubbles: true, ...init });
	target.dispatchEvent(event);
	return event;
}

describe("isTyping", () => {
	it("is true in a field and false elsewhere", () => {
		for (const tag of ["input", "textarea", "select"]) {
			expect(isTyping(document.createElement(tag))).toBe(true);
		}
		expect(isTyping(document.createElement("button"))).toBe(false);
		expect(isTyping(document.body)).toBe(false);
		expect(isTyping(null)).toBe(false);
	});
});

describe("shortcutOf", () => {
	const keyOf = (init: KeyboardEventInit, target: Element = document.body) => {
		let key: string | undefined = "unset";
		const listen = (event: KeyboardEvent) => {
			key = shortcutOf(event);
		};
		document.addEventListener("keydown", listen);
		press(target, init);
		document.removeEventListener("keydown", listen);
		return key;
	};

	it("is the key, letters in lower case", () => {
		expect(keyOf({ key: "y" })).toBe("y");
		expect(keyOf({ key: "Y", shiftKey: true })).toBe("y");
		expect(keyOf({ key: "?" })).toBe("?");
		expect(keyOf({ key: "Escape" })).toBe("Escape");
	});

	it("is nothing for a combination the browser owns, a held key or a field", () => {
		expect(keyOf({ key: "c", ctrlKey: true })).toBeUndefined();
		expect(keyOf({ key: "c", metaKey: true })).toBeUndefined();
		expect(keyOf({ key: "c", altKey: true })).toBeUndefined();
		expect(keyOf({ key: "y", repeat: true })).toBeUndefined();
		const field = document.createElement("input");
		document.body.append(field);
		expect(keyOf({ key: "y" }, field)).toBeUndefined();
		field.remove();
	});
});

describe("useShortcuts", () => {
	function Listener({ onKey }: { onKey: (key: string) => void }) {
		useShortcuts(onKey);
		return <input aria-label="field" />;
	}

	it("hears a key pressed on the page, but not one typed in a field", () => {
		const heard: string[] = [];
		const { getByLabelText } = render(
			<Listener onKey={(k) => heard.push(k)} />,
		);
		fireEvent.keyDown(document.body, { key: "j" });
		fireEvent.keyDown(getByLabelText("field"), { key: "k" });
		expect(heard).toEqual(["j"]);
	});

	it("stops listening when the component goes away, and uses the latest handler", () => {
		const first: string[] = [];
		const second: string[] = [];
		const { rerender, unmount } = render(
			<Listener onKey={(k) => first.push(k)} />,
		);
		rerender(<Listener onKey={(k) => second.push(k)} />);
		fireEvent.keyDown(document.body, { key: "j" });
		act(() => unmount());
		fireEvent.keyDown(document.body, { key: "k" });
		expect(first).toEqual([]);
		expect(second).toEqual(["j"]);
	});
});
