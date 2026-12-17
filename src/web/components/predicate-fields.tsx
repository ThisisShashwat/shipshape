import {
	type DraftPredicate,
	type Kind,
	kindInfo,
	kinds,
} from "../pack-draft.ts";

type Props = {
	/** Makes the ids of the fields and their hints unique on the page: `rule-1`, `rule-1-condition`. */
	prefix: string;
	value: DraftPredicate;
	onChange: (next: DraftPredicate) => void;
};

/** The kind of test, and the list or the number it needs. */
export function PredicateFields({ prefix, value, onChange }: Props) {
	const info = kindInfo[value.kind];

	function changeKind(kind: Kind) {
		// A list may still make sense for another kind of test (files present, files absent); a
		// number does not (a count of topics is not a share of the code), so it starts again. A
		// choice is one word that means nothing to a list, and a list means nothing to a choice.
		const choice = kindInfo[kind].choice;
		const list =
			choice || info.choice ? (choice?.options[0]?.value ?? "") : value.list;
		onChange({
			...value,
			kind,
			list,
			number: kindInfo[kind].number?.start ?? "",
		});
	}

	return (
		<>
			<label>
				What it checks
				<select
					value={value.kind}
					onChange={(event) => changeKind(event.currentTarget.value as Kind)}
				>
					{kinds.map((kind) => (
						<option key={kind} value={kind}>
							{kindInfo[kind].label}
						</option>
					))}
				</select>
			</label>
			{info.choice ? (
				<>
					<label>
						{info.choice.label}
						<select
							value={value.list}
							aria-describedby={`${prefix}-choice-hint`}
							onChange={(event) =>
								onChange({ ...value, list: event.currentTarget.value })
							}
						>
							{info.choice.options.map((option) => (
								<option key={option.value} value={option.value}>
									{option.label}
								</option>
							))}
						</select>
					</label>
					<p id={`${prefix}-choice-hint`} class="small">
						{info.choice.hint}
					</p>
				</>
			) : null}
			{info.list ? (
				<>
					<label>
						{info.list.label}
						<textarea
							rows={3}
							spellcheck={false}
							value={value.list}
							aria-describedby={`${prefix}-list-hint`}
							onInput={(event) =>
								onChange({ ...value, list: event.currentTarget.value })
							}
						/>
					</label>
					<p id={`${prefix}-list-hint`} class="small">
						{info.list.hint}
					</p>
				</>
			) : null}
			{info.number ? (
				<>
					<label>
						{info.number.label}
						<input
							type="text"
							inputMode="decimal"
							value={value.number}
							aria-describedby={`${prefix}-number-hint`}
							onInput={(event) =>
								onChange({ ...value, number: event.currentTarget.value })
							}
						/>
					</label>
					<p id={`${prefix}-number-hint`} class="small">
						{info.number.hint}
					</p>
				</>
			) : null}
		</>
	);
}
