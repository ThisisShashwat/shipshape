import { projectTypes } from "../../model/project-type.ts";
import {
	type Audience,
	blankRule,
	type DraftPack,
	type DraftRule,
	suggestId,
} from "../pack-draft.ts";
import { PredicateFields } from "./predicate-fields.tsx";

type Props = {
	draft: DraftPack;
	onChange: (next: DraftPack) => void;
	onSave: () => void;
	onCancel: () => void;
	/** Why the last try to save did not, every reason; empty when there is none. */
	errors: readonly string[];
	/** The pack being edited, or nothing for a new one: it changes what the page says. */
	editing: boolean;
};

const audiences: readonly { id: Audience; label: string }[] = [
	{ id: "all", label: "Every project" },
	{ id: "software", label: "Software projects (not hardware)" },
	{ id: "types", label: "Only these kinds of project" },
];

/** One rule of the pack, as a group of fields. */
function RuleFields({
	number,
	rule,
	onChange,
	onRemove,
	removable,
}: {
	number: number;
	rule: DraftRule;
	onChange: (next: DraftRule) => void;
	onRemove: () => void;
	removable: boolean;
}) {
	const prefix = `rule-${number}`;
	const toggleType = (type: (typeof projectTypes)[number], on: boolean) =>
		onChange({
			...rule,
			types: on
				? [...rule.types, type]
				: rule.types.filter((one) => one !== type),
		});
	return (
		<fieldset class="pack-rule">
			<legend>Rule {number}</legend>
			<label>
				Title
				<input
					type="text"
					value={rule.title}
					onInput={(event) =>
						onChange({ ...rule, title: event.currentTarget.value })
					}
				/>
			</label>
			<label>
				Level
				<select
					value={rule.level}
					onChange={(event) =>
						onChange({
							...rule,
							level: event.currentTarget.value as DraftRule["level"],
						})
					}
				>
					<option value="recommended">Recommended: only warns</option>
					<option value="required">
						Required: a failure means changes are needed
					</option>
				</select>
			</label>
			<label>
				Who it is for
				<select
					value={rule.audience}
					onChange={(event) =>
						onChange({
							...rule,
							audience: event.currentTarget.value as Audience,
						})
					}
				>
					{audiences.map((audience) => (
						<option key={audience.id} value={audience.id}>
							{audience.label}
						</option>
					))}
				</select>
			</label>
			{rule.audience === "types" ? (
				<fieldset>
					<legend>Kinds of project</legend>
					<div class="types">
						{projectTypes.map((type) => (
							<label class="inline" key={type}>
								<input
									type="checkbox"
									checked={rule.types.includes(type)}
									onChange={(event) =>
										toggleType(type, event.currentTarget.checked)
									}
								/>
								{type}
							</label>
						))}
					</div>
				</fieldset>
			) : null}
			<PredicateFields
				prefix={prefix}
				value={rule.predicate}
				onChange={(predicate) => onChange({ ...rule, predicate })}
			/>
			<label class="inline">
				<input
					type="checkbox"
					checked={rule.conditional}
					onChange={(event) =>
						onChange({ ...rule, conditional: event.currentTarget.checked })
					}
				/>
				Only for projects that meet another test
			</label>
			{rule.conditional ? (
				<fieldset>
					<legend>The other test</legend>
					<PredicateFields
						prefix={`${prefix}-condition`}
						value={rule.condition}
						onChange={(condition) => onChange({ ...rule, condition })}
					/>
					<label>
						What a project that meets it has
						<input
							type="text"
							value={rule.describes}
							aria-describedby={`${prefix}-describes-hint`}
							onInput={(event) =>
								onChange({ ...rule, describes: event.currentTarget.value })
							}
						/>
					</label>
					<p id={`${prefix}-describes-hint`} class="small">
						Finishes the sentence "This rule is for projects that have ...",
						such as "a KiCad PCB project". A project that does not meet the test
						is told the rule is not for it.
					</p>
				</fieldset>
			) : null}
			<label>
				How to fix it (20 to 400 characters)
				<textarea
					rows={3}
					value={rule.fix}
					onInput={(event) =>
						onChange({ ...rule, fix: event.currentTarget.value })
					}
				/>
			</label>
			<label>
				The sentence of the program's page it comes from (10 to 300 characters)
				<textarea
					rows={2}
					value={rule.says}
					onInput={(event) =>
						onChange({ ...rule, says: event.currentTarget.value })
					}
				/>
			</label>
			<label>
				The page that sentence is on (optional)
				<input
					type="url"
					value={rule.page}
					aria-describedby={`${prefix}-page-hint`}
					onInput={(event) =>
						onChange({ ...rule, page: event.currentTarget.value })
					}
				/>
			</label>
			<p id={`${prefix}-page-hint`} class="small">
				Leave it empty when it is the pack's own page.
			</p>
			{removable ? (
				<button type="button" class="plain" onClick={onRemove}>
					Remove rule {number}
				</button>
			) : null}
		</fieldset>
	);
}

/** The form of one pack: the program, then its rules, then save. Every reason a pack cannot be saved is listed above the buttons. */
export function PackEditor({
	draft,
	onChange,
	onSave,
	onCancel,
	errors,
	editing,
}: Props) {
	const setRule = (index: number, next: DraftRule) =>
		onChange({
			...draft,
			rules: draft.rules.map((rule, at) => (at === index ? next : rule)),
		});

	/** The id of a new pack follows the name while the person has not chosen one of their own. A saved pack keeps its id: the program choice and the command line name it by it. */
	function setName(name: string) {
		const followed =
			!editing && (draft.id === "" || draft.id === suggestId(draft.name));
		onChange({ ...draft, name, ...(followed ? { id: suggestId(name) } : {}) });
	}

	return (
		<form
			class="pack-editor"
			aria-label={editing ? "Edit a pack" : "Make a pack"}
			// Our own list of reasons says everything at once; the browser's check would stop at the first field and say it its own way.
			noValidate
			onSubmit={(event) => {
				event.preventDefault();
				onSave();
			}}
		>
			<fieldset>
				<legend>The program</legend>
				<label>
					Name
					<input
						type="text"
						value={draft.name}
						onInput={(event) => setName(event.currentTarget.value)}
					/>
				</label>
				<label>
					Id
					<input
						type="text"
						value={draft.id}
						readOnly={editing}
						spellcheck={false}
						autoCapitalize="none"
						aria-describedby="pack-id-hint"
						onInput={(event) =>
							onChange({ ...draft, id: event.currentTarget.value })
						}
					/>
				</label>
				<p id="pack-id-hint" class="small">
					Lower case letters and digits only, up to 24. It names the pack in the
					command line (the file's id) and numbers its rules, such as PROG-
					{draft.id.toUpperCase() || "ID"}-1. It cannot be the id of a program
					shipshape has rules for.
					{editing
						? " A saved pack keeps its id: for another id, make a new pack."
						: ""}
				</p>
				<label>
					The program's public page
					<input
						type="url"
						value={draft.page}
						aria-describedby="pack-page-hint"
						onInput={(event) =>
							onChange({ ...draft, page: event.currentTarget.value })
						}
					/>
				</label>
				<p id="pack-page-hint" class="small">
					An https address. State only what that page states: a rule is the
					page's own requirement, and each one carries the sentence it comes
					from.
				</p>
				<label>
					The day the page was read
					<input
						type="date"
						value={draft.readOn}
						onInput={(event) =>
							onChange({ ...draft, readOn: event.currentTarget.value })
						}
					/>
				</label>
			</fieldset>

			{draft.rules.map((rule, index) => (
				<RuleFields
					// A rule has no id of its own: its place in the list is its number.
					key={index}
					number={index + 1}
					rule={rule}
					removable={draft.rules.length > 1}
					onChange={(next) => setRule(index, next)}
					onRemove={() =>
						onChange({
							...draft,
							rules: draft.rules.filter((_, at) => at !== index),
						})
					}
				/>
			))}
			<button
				type="button"
				onClick={() =>
					onChange({ ...draft, rules: [...draft.rules, blankRule()] })
				}
			>
				Add a rule
			</button>

			{errors.length > 0 ? (
				<div role="alert" class="problem pack-errors">
					<p>The pack was not saved:</p>
					<ul>
						{errors.map((error) => (
							<li key={error}>{error}</li>
						))}
					</ul>
				</div>
			) : null}
			<div class="row">
				<button type="submit">Save the pack</button>
				<button type="button" class="plain" onClick={onCancel}>
					Cancel
				</button>
			</div>
		</form>
	);
}
