import { useEffect, useRef } from "preact/hooks";

/** Whether a key press happened in something the person types into: a shortcut must leave it alone. */
export function isTyping(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	return (
		target.isContentEditable ||
		target.tagName === "INPUT" ||
		target.tagName === "TEXTAREA" ||
		target.tagName === "SELECT"
	);
}

/**
 * The key of a press that is meant as a shortcut, or undefined: a plain key, not held down, not typed
 * into a field, not part of a combination with Ctrl, Alt or the system key (which the browser owns).
 * A letter is returned in lower case.
 */
export function shortcutOf(event: KeyboardEvent): string | undefined {
	if (event.defaultPrevented || event.repeat) return undefined;
	if (event.ctrlKey || event.metaKey || event.altKey) return undefined;
	if (isTyping(event.target)) return undefined;
	return event.key.length === 1 ? event.key.toLowerCase() : event.key;
}

/** Call `onShortcut` for every shortcut key pressed anywhere on the page, with the latest closure each time. */
export function useShortcuts(
	onShortcut: (key: string, event: KeyboardEvent) => void,
): void {
	const latest = useRef(onShortcut);
	latest.current = onShortcut;
	useEffect(() => {
		const listen = (event: KeyboardEvent) => {
			const key = shortcutOf(event);
			if (key !== undefined) latest.current(key, event);
		};
		document.addEventListener("keydown", listen);
		return () => document.removeEventListener("keydown", listen);
	}, []);
}
