import { useEffect, useState } from "preact/hooks";
import { ruleById } from "../../catalogue/index.ts";
import type { Answer } from "../../model/outcome.ts";
import { reviewComment } from "../../report/comment.ts";
import { toJson } from "../../report/json.ts";
import { CheckFormView } from "../components/check-form.tsx";
import { ProgramSection } from "../components/program-section.tsx";
import { ResultRow } from "../components/result-row.tsx";
import { checkShortcuts, ShortcutHelp } from "../components/shortcut-help.tsx";
import { VerdictBanner } from "../components/verdict-banner.tsx";
import { useShortcuts } from "../keys.ts";
import { usePrograms } from "../programs.ts";
import {
	answerChoices,
	nextOpen,
	openIds,
	questionOf,
	shownOrder,
	step,
} from "../questions.ts";
import { groupResults, reportFilename } from "../results.ts";
import type { Settings } from "../settings.ts";
import { copyText, downloadText } from "../share.ts";
import type { CheckStore } from "../store.ts";

const helpId = "shortcut-help";

const plural = (count: number, one: string, many: string) =>
	count === 1 ? one : many;

/** Check one project: the form, then the verdict, the questions that wait for the person and the results grouped by area, then the rules of the chosen program, if any. */
export function CheckPage({
	store,
	settings,
}: {
	store: CheckStore;
	settings: Settings;
}) {
	const { form, state } = store;
	const programs = usePrograms();
	const [missingCodeUrl, setMissingCodeUrl] = useState(false);
	/** The result the keyboard is on. */
	const [cursor, setCursor] = useState<string | undefined>();
	const [notice, setNotice] = useState("");
	/** The review comment, shown to copy by hand when the browser did not allow copying. */
	const [handCopy, setHandCopy] = useState<string | undefined>();
	const [helpOpen, setHelpOpen] = useState(false);
	const current = state.value;
	const results = current.status === "done" ? current.report.results : [];

	// A keyboard user should land on the verdict when the check finishes, not stay on the button.
	useEffect(() => {
		if (current.status === "done") document.getElementById("verdict")?.focus();
	}, [current.status]);

	// The row the keyboard is on takes focus, so a screen reader reads it.
	useEffect(() => {
		if (cursor === undefined) return;
		const row = [...document.querySelectorAll("[data-rule]")].find(
			(element) => element.getAttribute("data-rule") === cursor,
		);
		if (row instanceof HTMLElement) {
			row.focus();
			row.scrollIntoView?.({ block: "nearest" });
		}
	}, [cursor]);

	function submit() {
		const empty = form.value.codeUrl.trim() === "";
		setMissingCodeUrl(empty);
		if (empty) return;
		setCursor(undefined);
		setNotice("");
		setHandCopy(undefined);
		void store.run();
	}

	/** Answer one rule, say so, and move the keyboard on to the next question when `advance` is set. */
	function answerRule(
		ruleId: string,
		answer: Answer | undefined,
		advance: boolean,
	) {
		store.answer(ruleId, answer);
		const after = store.state.value;
		if (after.status !== "done") return;
		const open = openIds(after.report.results);
		const title = ruleById.get(ruleId)?.title ?? ruleId;
		const said = answerChoices.find((choice) => choice.answer === answer);
		setNotice(
			`${title}: ${said ? `answered "${said.label}"` : "answer cleared"}. ${open.size} ${plural(open.size, "question waits", "questions wait")} for an answer.`,
		);
		setCursor(
			advance
				? (nextOpen(shownOrder(after.report.results), open, ruleId, 1) ??
						ruleId)
				: ruleId,
		);
	}

	function answerFromKeyboard(answer: Answer) {
		const order = shownOrder(results);
		const onQuestion = results.some(
			(result) => result.ruleId === cursor && questionOf(result),
		);
		const target =
			cursor === undefined
				? nextOpen(order, openIds(results), undefined, 1)
				: onQuestion
					? cursor
					: undefined;
		if (target === undefined) {
			setNotice(
				cursor === undefined
					? "No question is waiting for an answer."
					: "This result has no question. Press ] to go to the next one that does.",
			);
			return;
		}
		answerRule(target, answer, true);
	}

	function jump(direction: 1 | -1) {
		const next = nextOpen(
			shownOrder(results),
			openIds(results),
			cursor,
			direction,
		);
		if (next === undefined)
			setNotice("No other question is waiting for an answer.");
		else setCursor(next);
	}

	async function copyComment() {
		if (current.status !== "done") return;
		const text = reviewComment(current.report);
		if (await copyText(text)) {
			setHandCopy(undefined);
			setNotice("The review comment is copied.");
		} else {
			setHandCopy(text);
			setNotice(
				"The browser did not allow copying. The comment is below, to select and copy by hand.",
			);
		}
	}

	function downloadReport() {
		if (current.status !== "done") return;
		const name = reportFilename(current.submission);
		downloadText(name, toJson(current.report));
		setNotice(`The report is downloaded as ${name}.`);
	}

	useShortcuts((key, event) => {
		if (key === "?") return setHelpOpen((open) => !open);
		if (key === "Escape") return setHelpOpen(false);
		if (key === "/") {
			event.preventDefault();
			return document.getElementById("code-url")?.focus();
		}
		if (current.status !== "done") return;
		const order = shownOrder(results);
		if (key === "j") return setCursor(step(order, cursor, 1));
		if (key === "k") return setCursor(step(order, cursor, -1));
		if (key === "]") return jump(1);
		if (key === "[") return jump(-1);
		if (key === "c") return void copyComment();
		const choice = answerChoices.find((one) => one.key === key);
		if (choice) answerFromKeyboard(choice.answer);
	});

	const grouped =
		current.status === "done"
			? groupResults(current.report.results)
			: undefined;
	const waiting = openIds(results).size;

	return (
		<>
			<h2 id="page-title" tabIndex={-1}>
				Check a project
			</h2>
			<CheckFormView
				form={form.value}
				running={current.status === "running"}
				missingCodeUrl={missingCodeUrl}
				programs={programs}
				program={settings.program.value}
				onProgram={settings.setProgram}
				onChange={(change) => {
					form.value = { ...form.value, ...change };
				}}
				onSubmit={submit}
			/>
			<div role="status" class="progress">
				{current.status === "running"
					? "Checking the project. This reads the repository and the pages, which takes a few seconds."
					: ""}
			</div>
			{current.status === "failed" ? (
				<p role="alert" class="problem">
					{current.engineMissing
						? "The code that runs the checks could not be loaded, so nothing was checked. Check your connection, then press Check again or reload the page."
						: `Something went wrong that should not have: ${current.message}. The check did not finish, so nothing below is a result. Please report it.`}
				</p>
			) : null}
			{current.status === "done" && grouped ? (
				<>
					<VerdictBanner report={current.report} />
					<div class="actions">
						<button
							type="button"
							aria-keyshortcuts="c"
							onClick={() => void copyComment()}
						>
							Copy review comment
						</button>
						<button type="button" onClick={downloadReport}>
							Download JSON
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
					<p role="status" class="notice">
						{notice}
					</p>
					{handCopy !== undefined ? (
						<label>
							Review comment
							<textarea readOnly rows={10} value={handCopy} />
						</label>
					) : null}
					{helpOpen ? (
						<ShortcutHelp id={helpId} items={checkShortcuts} />
					) : null}
					{waiting > 0 ? (
						<p class="waiting">
							{waiting} {plural(waiting, "question waits", "questions wait")}{" "}
							for your answer. Press <kbd>]</kbd> to go to the first.
						</p>
					) : null}
					{grouped.groups.map((group) => (
						<section key={group.key} class="group">
							<h3>{group.title}</h3>
							<ul class="results">
								{group.results.map((result) => (
									<ResultRow
										key={result.ruleId}
										result={result}
										current={cursor === result.ruleId}
										onAnswer={(answer) =>
											answerRule(result.ruleId, answer, false)
										}
									/>
								))}
							</ul>
						</section>
					))}
					{grouped.notApplicable.length > 0 ? (
						<details class="not-applicable">
							<summary>
								Rules written for other kinds of project (
								{grouped.notApplicable.length})
							</summary>
							<p>
								{grouped.notApplicable
									.map((result) => result.ruleId)
									.join(", ")}
							</p>
						</details>
					) : null}
					{current.report.program ? (
						<ProgramSection program={current.report.program} />
					) : null}
				</>
			) : null}
		</>
	);
}
