import { compareChecks, sinceParts } from "../../report/since.ts";
import type { Snapshot } from "../../report/snapshot.ts";

const capitalised = (text: string) =>
	`${text.slice(0, 1).toUpperCase()}${text.slice(1)}`;

/**
 * What changed since this browser last checked the same project: the rules that now pass, the ones
 * that now fail or warn, how the verdict moved. A file of its own, fetched when a project is checked
 * again (see `since-slot.tsx`).
 */
export function SinceChecks({ was, now }: { was: Snapshot; now: Snapshot }) {
	const since = compareChecks(was, now);
	const { when, verdict, changes, same } = sinceParts(since);
	return (
		<section class="since" aria-labelledby="since-heading">
			<h3 id="since-heading">Since the check of {when}</h3>
			{changes.length === 0 ? (
				<p>
					{capitalised(verdict)}, and none of the {since.same} rules compared
					changed.
				</p>
			) : (
				<>
					<p>{capitalised(verdict)}.</p>
					<ul>
						{changes.map((line) => (
							<li key={line}>{line}</li>
						))}
						<li>{same}</li>
					</ul>
				</>
			)}
		</section>
	);
}
