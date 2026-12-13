import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Loaded } from "../../model/once-loaded.ts";

/** One loader for each value a page needs. */
type Needs<T extends unknown[]> = { [K in keyof T]: Loaded<T[K]> };

/** The values of the loaders, or undefined while one of them has not arrived. */
function valuesOf<T extends unknown[]>(needs: Needs<T>): T | undefined {
	const values = needs.map((need) => need.loaded());
	return values.every((value) => value !== undefined)
		? (values as T)
		: undefined;
}

/**
 * A page whose code is a file of its own, fetched when its route is first opened (so a visitor who
 * only checks a project never downloads the others). Until it arrives the page says it is loading,
 * and if it cannot be fetched (offline, or the site changed since this page was opened) it says so
 * and offers to try again. The loaders remember what arrived, so a page seen once opens at once.
 */
export function WhenLoaded<T extends unknown[]>({
	title,
	needs,
	children,
}: {
	/** The page's name, for the words shown while it is not there. */
	title: string;
	needs: Needs<T>;
	children: (values: T) => ComponentChildren;
}) {
	const [values, setValues] = useState(() => valuesOf(needs));
	const [failed, setFailed] = useState(false);
	const [attempt, setAttempt] = useState(0);
	/** The placeholder had the keyboard's focus when the page came, so the page's own heading gets it. */
	const refocus = useRef(false);

	// A new attempt is the only reason to ask again; `needs` is a new list on each render.
	useEffect(() => {
		if (valuesOf(needs)) return;
		let current = true;
		setFailed(false);
		Promise.all(needs.map((need) => need.load())).then(
			() => {
				if (!current) return;
				refocus.current = document.activeElement?.id === "page-title";
				setValues(valuesOf(needs));
			},
			() => {
				if (current) setFailed(true);
			},
		);
		return () => {
			current = false;
		};
	}, [attempt]);

	const shown = values !== undefined;
	useEffect(() => {
		if (!shown || !refocus.current) return;
		refocus.current = false;
		document.getElementById("page-title")?.focus();
	}, [shown]);

	if (values) return <>{children(values)}</>;
	return failed ? (
		<div class="page-loading">
			<p id="page-title" tabIndex={-1} role="alert" class="problem">
				The code of the {title} page could not be loaded. Check your connection,
				then try again or reload the page.
			</p>
			<button type="button" onClick={() => setAttempt(attempt + 1)}>
				Try again
			</button>
		</div>
	) : (
		<p id="page-title" tabIndex={-1} role="status" class="page-loading">
			Loading the {title} page.
		</p>
	);
}
