import { useState } from "preact/hooks";
import type { ProgramPack } from "../../model/program.ts";
import { PackEditor } from "../components/pack-editor.tsx";
import { blankPack, type DraftPack, draftOf, packOf } from "../pack-draft.ts";
import type { PackStore } from "../pack-store.ts";
import { loadPrograms, usePrograms } from "../programs.ts";
import { downloadText } from "../share.ts";

/** What is being edited: the form, and the id the pack had when it was opened (nothing for a new pack). */
type Editing = { draft: DraftPack; replacing?: string };

const plural = (count: number, one: string, many: string) =>
	count === 1 ? one : many;

/** Today, in UTC, as the day a page was read: the way the packs of the programs date theirs. */
const today = () => new Date().toISOString().slice(0, 10);

/** The file a pack is exported as. */
const fileName = (pack: ProgramPack) => `shipshape-pack-${pack.id}.json`;

/**
 * The program packs a person makes: a list of their own, a form to make or change one, and a file
 * to bring one in or take one out. Packs stay in this browser; nothing here sends one anywhere.
 */
export function PacksPage({ store }: { store: PackStore }) {
	const programs = usePrograms();
	const packs = store.packs.value;
	const [editing, setEditing] = useState<Editing | undefined>();
	const [errors, setErrors] = useState<readonly string[]>([]);
	const [message, setMessage] = useState("");
	const [confirming, setConfirming] = useState<string | undefined>();
	const [startFrom, setStartFrom] = useState("");

	/** The ids a pack may not take: the programs shipshape has rules for. Waits for them to have loaded. */
	async function reservedIds(): Promise<string[]> {
		const loaded = await loadPrograms();
		return loaded.programs.map((pack) => pack.id);
	}

	async function save() {
		if (!editing) return;
		const made = packOf(editing.draft);
		if (!made.ok) return setErrors(made.errors);
		const result = store.save(
			made.pack,
			await reservedIds(),
			editing.replacing,
		);
		if (!result.ok) return setErrors(result.errors);
		setErrors([]);
		setEditing(undefined);
		setMessage(
			`Saved the pack ${result.pack.name} (${result.pack.rules.length} ${plural(result.pack.rules.length, "rule", "rules")}). Choose it under Program rules on the Check or Queue page.`,
		);
	}

	async function importFile(file: File | undefined) {
		if (!file) return;
		const result = store.importText(await file.text(), await reservedIds());
		if (result.ok) {
			setErrors([]);
			setMessage(
				`Imported the pack ${result.pack.name} (${result.pack.rules.length} ${plural(result.pack.rules.length, "rule", "rules")}).`,
			);
		} else {
			setMessage("");
			setErrors(result.errors);
		}
	}

	function edit(next: Editing | undefined) {
		setEditing(next);
		setErrors([]);
		setMessage("");
		setConfirming(undefined);
	}

	function startNew() {
		const base = programs.find((pack) => pack.id === startFrom);
		edit({
			draft: base
				? {
						...draftOf(base),
						// a copy is the person's own pack: it says nothing of the program's status
						status: undefined,
						statusObserved: undefined,
						endDate: undefined,
						id: `my${base.id}`,
						name: `${base.name}, my version`,
					}
				: blankPack(today()),
		});
	}

	return (
		<div class="packs-page">
			<h2 id="page-title" tabIndex={-1}>
				Packs
			</h2>
			<p>
				A pack is the list of extra rules one program adds to the universal
				ones: a language, a file, a host it does not accept. Make one for a
				program you run or review, and choose it under Program rules on the
				Check or Queue page: it is checked exactly as the programs shipshape has
				rules for. A pack states only what the program's public page states.
				Your packs stay in this browser and nothing here sends one anywhere;
				export one as a file to share it, or to check with it on the command
				line (
				<code>shipshape check &lt;code-url&gt; --program-file pack.json</code>).
			</p>

			{editing ? (
				<PackEditor
					draft={editing.draft}
					editing={editing.replacing !== undefined}
					errors={errors}
					onChange={(draft) => setEditing({ ...editing, draft })}
					onSave={() => void save()}
					onCancel={() => edit(undefined)}
				/>
			) : (
				<>
					<section aria-labelledby="own-packs-heading">
						<h3 id="own-packs-heading">Your packs</h3>
						{packs.length === 0 ? (
							<p>You have not made a pack yet.</p>
						) : (
							<ul class="results">
								{packs.map((pack) => (
									<li class="result" key={pack.id}>
										<h4>
											{pack.name} <code>{pack.id}</code>
										</h4>
										<p class="small">
											{pack.rules.length}{" "}
											{plural(pack.rules.length, "rule", "rules")}, from{" "}
											<a
												href={pack.page}
												target="_blank"
												rel="noopener noreferrer"
											>
												{pack.page}
											</a>
											, read {pack.readOn}
										</p>
										<div class="row">
											<button
												type="button"
												aria-label={`Edit ${pack.name}`}
												onClick={() =>
													edit({ draft: draftOf(pack), replacing: pack.id })
												}
											>
												Edit
											</button>
											<button
												type="button"
												aria-label={`Export ${pack.name}`}
												onClick={() => {
													downloadText(
														fileName(pack),
														`${JSON.stringify(pack, null, 2)}\n`,
													);
													setMessage(`Downloaded ${fileName(pack)}.`);
												}}
											>
												Export
											</button>
											{confirming === pack.id ? (
												<span class="row" role="alert">
													Delete {pack.name}?
													<button
														type="button"
														onClick={() => {
															store.remove(pack.id);
															setConfirming(undefined);
															setMessage(`Deleted the pack ${pack.name}.`);
														}}
													>
														Yes, delete it
													</button>
													<button
														type="button"
														class="plain"
														onClick={() => setConfirming(undefined)}
													>
														Keep it
													</button>
												</span>
											) : (
												<button
													type="button"
													class="plain"
													aria-label={`Delete ${pack.name}`}
													onClick={() => setConfirming(pack.id)}
												>
													Delete
												</button>
											)}
										</div>
									</li>
								))}
							</ul>
						)}
					</section>

					<section aria-labelledby="new-pack-heading">
						<h3 id="new-pack-heading">Make or bring a pack</h3>
						<div class="row">
							<button type="button" onClick={startNew}>
								Make a pack
							</button>
							<label class="inline">
								Start from
								<select
									value={startFrom}
									onChange={(event) => setStartFrom(event.currentTarget.value)}
								>
									<option value="">an empty pack</option>
									{programs.map((pack) => (
										<option key={pack.id} value={pack.id}>
											a copy of {pack.name}
										</option>
									))}
								</select>
							</label>
						</div>
						<label class="inline">
							Import a pack file
							<input
								type="file"
								accept="application/json,.json"
								onChange={(event) => {
									void importFile(event.currentTarget.files?.[0]);
									event.currentTarget.value = "";
								}}
							/>
						</label>
						{errors.length > 0 ? (
							<div role="alert" class="problem pack-errors">
								<p>The file was not imported:</p>
								<ul>
									{errors.map((error) => (
										<li key={error}>{error}</li>
									))}
								</ul>
							</div>
						) : null}
					</section>
				</>
			)}
			<p role="status" class="notice">
				{message}
			</p>
		</div>
	);
}
