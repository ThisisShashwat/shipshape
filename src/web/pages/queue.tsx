import { useEffect, useState } from "preact/hooks";
import { verdictText } from "../../catalogue/verdict-text.ts";
import { utcTime } from "../../catalogue/why-text.ts";
import { estimateRequests } from "../../engine/estimate.ts";
import { oneLine, plainText } from "../../report/plain-text.ts";
import { ProgramChoice } from "../components/program-choice.tsx";
import { queueShortcuts, ShortcutHelp } from "../components/shortcut-help.tsx";
import { useShortcuts } from "../keys.ts";
import { usePrograms } from "../programs.ts";
import { queueComments } from "../queue-comments.ts";
import { queueCsv } from "../queue-csv.ts";
import type { QueueStore } from "../queue-store.ts";
import { type Filter, filters, type Sort, sorts } from "../queue-view.ts";
import { navigate } from "../router.ts";
import type { Settings } from "../settings.ts";
import { downloadText } from "../share.ts";

const helpId = "queue-shortcut-help";
const previewRows = 5;
const csvName = "shipshape-queue.csv";
const commentsName = "shipshape-queue-comments.md";

const plural = (count: number, one: string, many: string) =>
	count === 1 ? one : many;

/** A pasted or chosen file as rows, a run that goes one row at a time, and the table of verdicts. */
export function QueuePage({
	queue,
	settings,
	now,
}: {
	queue: QueueStore;
	settings: Settings;
	now: () => Date;
}) {
	const programs = usePrograms();
	const [paste, setPaste] = useState("");
	/** The row (its number in the file) the keyboard is on. */
	const [cursor, setCursor] = useState<number | undefined>();
	const [helpOpen, setHelpOpen] = useState(false);
	const [pausing, setPausing] = useState(false);
	const [notice, setNotice] = useState("");
	const rows = queue.rows.value;
	const view = queue.view.value;
	const run = queue.run.value;
	const reading = queue.reading.value;
	const preview = queue.preview.value;
	const summaries = queue.summaries.value;
	const checked = rows.filter((row) => summaries[String(row.row)]).length;
	const unchecked = rows.length - checked;

	useEffect(() => {
		if (run.status !== "running") setPausing(false);
	}, [run.status]);

	// The row the keyboard is on takes focus, so a screen reader reads it.
	useEffect(() => {
		if (cursor === undefined) return;
		const row = [...document.querySelectorAll("tr[data-row]")].find(
			(element) => element.getAttribute("data-row") === String(cursor),
		);
		if (row instanceof HTMLElement) {
			row.focus();
			row.scrollIntoView?.({ block: "nearest" });
		}
	}, [cursor]);

	function open(row: number) {
		queue.open(row);
		navigate("check");
	}

	async function chooseFile(file: File | undefined) {
		if (file) queue.read(await file.text());
	}

	function downloadTable() {
		downloadText(csvName, queueCsv(view), "text/csv");
		setNotice(`The table is downloaded as ${csvName}.`);
	}

	function downloadComments() {
		const shown = queue.commentRows(view);
		const written = shown.filter((row) => row.report).length;
		if (written === 0) {
			setNotice(
				"None of the rows shown was checked in this visit, so there is no comment to write. Check the rows first.",
			);
			return;
		}
		downloadText(commentsName, queueComments(shown), "text/markdown");
		setNotice(
			`The comments of ${written} of ${shown.length} ${plural(shown.length, "row", "rows")} are downloaded as ${commentsName}.`,
		);
	}

	useShortcuts((key, event) => {
		if (key === "?") return setHelpOpen((now) => !now);
		if (key === "Escape") return setHelpOpen(false);
		if (key === "/") {
			event.preventDefault();
			return document.getElementById("paste-rows")?.focus();
		}
		const order = view.map((row) => row.row);
		const at = cursor === undefined ? -1 : order.indexOf(cursor);
		if (key === "j")
			return setCursor(order[Math.min(order.length - 1, at + 1)]);
		if (key === "k") return setCursor(order[Math.max(0, at - 1)]);
		if (key === "]") return setCursor(queue.nextWaiting(cursor, 1) ?? cursor);
		if (key === "[") return setCursor(queue.nextWaiting(cursor, -1) ?? cursor);
		// Enter on a button or a link does what that control does; only a bare row is opened here.
		const target = event.target;
		const onControl =
			target instanceof Element &&
			target.closest("button, a, select, summary") !== null;
		if (key === "Enter" && cursor !== undefined && !onControl) open(cursor);
	});

	return (
		<div class="queue-page">
			<h2 id="page-title" tabIndex={-1}>
				Queue
			</h2>
			<p>
				Check many submissions one after another: paste rows from a spreadsheet,
				or choose a CSV file. Every column shipshape does not read is dropped at
				once, so names and email addresses in the file go nowhere.
			</p>
			<ProgramChoice
				programs={programs}
				now={now}
				value={settings.program.value}
				onChange={settings.setProgram}
			/>
			<p class="small">
				Rows read in this visit are judged again at once with a new choice; if
				the program's rules read the HTML pages, the pages of those rows are
				read now, one row at a time, with no GitHub request. Rows kept from an
				earlier visit are checked again.
			</p>

			<section aria-labelledby="add-heading">
				<h3 id="add-heading">Add rows</h3>
				<label>
					Paste rows, with a header row
					<textarea
						id="paste-rows"
						rows={5}
						spellcheck={false}
						value={paste}
						onInput={(event) => setPaste(event.currentTarget.value)}
					/>
				</label>
				<p class="small">
					Columns read: Code URL, Playable URL, Screenshot, Description, Type
					and Previous submission date.
				</p>
				<div class="row">
					<button
						type="button"
						disabled={paste.trim() === ""}
						onClick={() => queue.read(paste)}
					>
						Preview the rows
					</button>
					<label class="inline">
						Or choose a CSV file
						<input
							type="file"
							accept=".csv,.tsv,.txt,text/csv,text/plain"
							onChange={(event) => {
								void chooseFile(event.currentTarget.files?.[0]);
								event.currentTarget.value = "";
							}}
						/>
					</label>
				</div>
			</section>

			<p role="status" class="notice">
				{preview?.ok
					? `Preview ready: ${preview.imported.rows.length} ${plural(preview.imported.rows.length, "row", "rows")} can be checked.`
					: ""}
			</p>
			{preview?.ok === false ? (
				<p role="alert" class="problem">
					{plainText(preview.message)}
				</p>
			) : null}
			{preview?.ok ? (
				<section class="preview" aria-labelledby="preview-heading">
					<h3 id="preview-heading">Preview</h3>
					<p>
						{preview.imported.rows.length}{" "}
						{plural(preview.imported.rows.length, "row", "rows")} can be
						checked.
						{preview.imported.ignoredColumns > 0
							? ` ${preview.imported.ignoredColumns} other ${plural(preview.imported.ignoredColumns, "column was", "columns were")} dropped: ${plural(preview.imported.ignoredColumns, "its", "their")} names and values are not kept.`
							: ""}
						{preview.truncated ? " Only the first 500 rows are used." : ""}
					</p>
					{preview.imported.problems.length > 0 ? (
						<ul>
							{preview.imported.problems.map((problem) => (
								<li key={problem.row}>{plainText(problem.message)}</li>
							))}
						</ul>
					) : null}
					<ol>
						{preview.imported.rows.slice(0, previewRows).map((row) => (
							<li key={row.row} value={row.row}>
								{oneLine(row.submission.codeUrl, 120)}
							</li>
						))}
					</ol>
					{preview.imported.rows.length > previewRows ? (
						<p class="small">
							and {preview.imported.rows.length - previewRows} more.
						</p>
					) : null}
					<p class="small">
						About{" "}
						{preview.imported.rows.reduce(
							(sum, row) => sum + estimateRequests(row.submission, []).api,
							0,
						)}{" "}
						GitHub requests. Without a token GitHub allows 60 an hour; a token
						goes in <a href="#/settings">Settings</a>.
						{rows.length > 0 ? " These rows replace the queue you have." : ""}
					</p>
					<div class="row">
						<button type="button" onClick={() => queue.accept()}>
							Use these rows
						</button>
						<button
							type="button"
							class="plain"
							onClick={() => queue.discardPreview()}
						>
							Discard
						</button>
					</div>
				</section>
			) : null}

			{rows.length > 0 ? (
				<section aria-labelledby="queue-heading">
					<h3 id="queue-heading">
						The queue ({rows.length} {plural(rows.length, "row", "rows")})
					</h3>
					<p role="status">
						{run.status === "running" && reading
							? `${pausing ? "Pausing after the row being read: " : ""}Reading the pages of ${reading.total} ${plural(reading.total, "row", "rows")} for the program: ${reading.done} of ${reading.total} done.`
							: run.status === "running"
								? pausing
									? `Pausing after the row being checked: ${checked} of ${rows.length} done.`
									: `Checking the rows: ${checked} of ${rows.length} done.`
								: run.status === "paused"
									? `Paused: ${checked} of ${rows.length} rows are checked.`
									: run.status === "limited"
										? `GitHub's request limit is used up, so the queue stopped before the next row. ${checked} of ${rows.length} rows are checked and kept. ${
												run.why.reason === "rate-limited" && run.why.resetAt
													? `The limit resets at ${utcTime(run.why.resetAt)}.`
													: "The limit resets within the hour."
											} Resume tries again at once.`
										: run.status === "failed"
											? run.engineMissing
												? "The code that runs the checks could not be loaded, so no row was read. Check your connection, then press the button again or reload the page."
												: `Something went wrong that should not have: ${plainText(run.message)}. Rows already checked are kept.`
											: run.status === "finished"
												? `All ${rows.length} rows are checked.`
												: `${checked} of ${rows.length} rows are checked.`}
					</p>
					{run.status === "idle" || run.status === "finished" ? (
						<p class="small">
							{unchecked > 0
								? `About ${queue.requestsNeeded.value} GitHub requests are needed for the rest. Without a token GitHub allows 60 an hour.`
								: ""}
						</p>
					) : null}
					<div class="actions">
						{run.status === "running" ? (
							<button
								type="button"
								disabled={pausing}
								onClick={() => {
									setPausing(true);
									queue.pause();
								}}
							>
								Pause
							</button>
						) : null}
						{run.status === "paused" || run.status === "limited" ? (
							<button type="button" onClick={() => void queue.resume()}>
								Resume
							</button>
						) : null}
						{unchecked > 0 &&
						(run.status === "idle" ||
							run.status === "finished" ||
							run.status === "failed") ? (
							<button type="button" onClick={() => void queue.start()}>
								{checked === 0
									? "Check the rows"
									: "Check the rows not checked yet"}
							</button>
						) : null}
						<button
							type="button"
							class="plain"
							disabled={run.status === "running"}
							onClick={() => void queue.restart()}
						>
							Check all again
						</button>
						<button
							type="button"
							class="plain"
							disabled={view.length === 0}
							onClick={downloadTable}
						>
							Download the table as CSV
						</button>
						<button
							type="button"
							class="plain"
							disabled={view.length === 0}
							onClick={downloadComments}
						>
							Download the comments
						</button>
						<button type="button" class="plain" onClick={() => queue.clear()}>
							Clear the queue
						</button>
						<button
							type="button"
							class="plain"
							aria-keyshortcuts="?"
							aria-expanded={helpOpen}
							aria-controls={helpId}
							onClick={() => setHelpOpen(!helpOpen)}
						>
							Keyboard shortcuts
						</button>
					</div>
					{notice ? (
						<p class="small" role="status">
							{notice}
						</p>
					) : null}
					{helpOpen ? (
						<ShortcutHelp id={helpId} items={queueShortcuts} />
					) : null}

					<div class="row">
						<label class="inline">
							Show
							<select
								value={queue.filter.value}
								onChange={(event) => {
									queue.filter.value = event.currentTarget.value as Filter;
								}}
							>
								{filters.map((filter) => (
									<option key={filter.id} value={filter.id}>
										{filter.label}
									</option>
								))}
							</select>
						</label>
						<label class="inline">
							Sort by
							<select
								value={queue.sort.value}
								onChange={(event) => {
									queue.sort.value = event.currentTarget.value as Sort;
								}}
							>
								{sorts.map((sort) => (
									<option key={sort.id} value={sort.id}>
										{sort.label}
									</option>
								))}
							</select>
						</label>
					</div>

					<div class="table-wrap">
						<table class="queue">
							<caption>
								{view.length} of {rows.length}{" "}
								{plural(rows.length, "row", "rows")} shown
							</caption>
							<thead>
								<tr>
									<th scope="col">Row</th>
									<th scope="col">Code URL</th>
									<th scope="col">Verdict</th>
									<th scope="col">Findings</th>
									<th scope="col">Questions waiting</th>
									<th scope="col">
										<span class="visually-hidden">Open</span>
									</th>
								</tr>
							</thead>
							<tbody>
								{view.map((row) => (
									<tr
										key={row.row}
										data-row={row.row}
										tabIndex={-1}
										aria-current={cursor === row.row ? "true" : undefined}
									>
										<th scope="row">{row.row}</th>
										<td class="url">{oneLine(row.submission.codeUrl, 80)}</td>
										<td>
											{row.summary ? (
												<span class={`status verdict-${row.summary.verdict}`}>
													{verdictText[row.summary.verdict].label}
												</span>
											) : (
												<span class="tag">Not checked yet</span>
											)}
										</td>
										<td>
											{row.summary
												? `${row.summary.failed} failed, ${row.summary.warnings} ${plural(row.summary.warnings, "warning", "warnings")}`
												: ""}
										</td>
										<td>{row.summary ? row.summary.waiting : ""}</td>
										<td>
											<button
												type="button"
												class="plain"
												aria-label={`Open row ${row.row}`}
												onClick={() => open(row.row)}
											>
												Open
											</button>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</section>
			) : null}
		</div>
	);
}
