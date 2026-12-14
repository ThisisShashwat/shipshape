import { useEffect, useState } from "preact/hooks";
import type { Snapshot } from "../../report/snapshot.ts";
import { sinceChecks } from "../page-modules.ts";

/**
 * The comparison with the check before, when the project was checked before. Its code is a file of
 * its own, fetched the first time it is needed; if it cannot be fetched nothing is shown, since the
 * report is complete without it.
 */
export function SinceSlot({
	since,
}: {
	since: { was: Snapshot; now: Snapshot } | undefined;
}) {
	const [code, setCode] = useState(() => sinceChecks.loaded());
	useEffect(() => {
		if (since === undefined || code !== undefined) return;
		sinceChecks.load().then(setCode, () => undefined);
	}, [since, code]);
	return since && code ? (
		<code.SinceChecks was={since.was} now={since.now} />
	) : null;
}
