import { useEffect, useState } from "preact/hooks";
import type { Answer } from "../../model/outcome.ts";
import { answersFile } from "../../report/answers-file.ts";
import { reviewComment } from "../../report/comment.ts";
import { formLink, submissionFromHash } from "../../report/form-link.ts";
import { toJson } from "../../report/json.ts";
import { answerChoices, openIds, questionOf } from "../../report/questions.ts";
import { everyResult, titleOf } from "../../report/rule-info.ts";
import { formOf, submissionKey } from "../check-run.ts";
import { CheckFormView } from "../components/check-form.tsx";
import { ProgramSection } from "../components/program-section.tsx";
import { ResultRow } from "../components/result-row.tsx";
import { checkShortcuts, ShortcutHelp } from "../components/shortcut-help.tsx";
import { SinceSlot } from "../components/since-slot.tsx";
import { VerdictBanner } from "../components/verdict-banner.tsx";
import { EngineLoadError, loadedEngine } from "../engine.ts";
import { useShortcuts } from "../keys.ts";
import { usePrograms } from "../programs.ts";
import { nextOpen, shownOrder, step } from "../questions.ts";
import { answersFilename, groupResults, reportFilename } from "../results.ts";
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
	now,
}: {
	store: CheckStore;
	settings: Settings;
	now: () => Date;
}) {
	const { form, state } = store;
	const programs = usePrograms();
	const [missingCodeUrl, setMissingCodeUrl] = useState(false);
	/** The result the keyboard is on. */
	const [cursor, setCursor] = useState<string | undefined>();
	const [notice, setNotice] = useState("");
	/** What was to be copied, shown to copy by hand when the browser did not allow copying. */
	const [handCopy, setHandCopy] = useState<
		{ label: string; text: string } | undefined
	>();
	/** The form was filled in from a link and has not been edited or checked since. */
	const [linked, setLinked] = useState(false);
	const [helpOpen, setHelpOpen] = useState(false);
	const current = state.value;
	const results = current.status === "done" ? current.report.results : [];
	const program =
		current.status === "done" ? current.report.program : undefined;
	/** Every result a person may answer: the universal rules' and the pack's. */
	const asked = current.status === "done" ? everyResult(current.report) : [];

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

	// A link that holds a project (`#/check?code=...`) fills the form, when the page opens and when
	// the address changes; nothing is checked until the person presses Check. The address is left as
	// it is, so it can be copied and shared as it stands.
	useEffect(() => {
		function fillFromLink() {
			const linked = submissionFromHash(location.hash);
			if (linked === undefined) return;
			store.fill(formOf(linked));
			setMissingCodeUrl(false);
			setCursor(undefined);
			setNotice("");
			setHandCopy(undefined);
			setLinked(true);
		}
		fillFromLink();
		window.addEventListener("hashchange", fillFromLink);
		return () => window.removeEventListener("hashchange", fillFromLink);
	}, [store]);

	function submit() {
		const empty = form.value.codeUrl.trim() === "";
		setMissingCodeUrl(empty);
		if (empty) return;
		setCursor(undefined);
		setNotice("");
		setHandCopy(undefined);
		setLinked(false);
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
		const everyAnswerable = everyResult(after.report);
		const open = openIds(everyAnswerable);
		const answered = everyAnswerable.find((result) => result.ruleId === ruleId);
		const title = answered ? titleOf(answered) : ruleId;
		const said = answerChoices.find((choice) => choice.answer === answer);
		setNotice(
			`${title}: ${said ? `answered "${said.label}"` : "answer cleared"}. ${open.size} ${plural(open.size, "question waits", "questions wait")} for an answer.`,
		);
		setCursor(
			advance
				? (nextOpen(
						shownOrder(after.report.results, after.report.program),
						open,
						ruleId,
						1,
					) ?? ruleId)
				: ruleId,
		);
	}

	function answerFromKeyboard(answer: Answer) {
		const order = shownOrder(results, program);
		const onQuestion = asked.some(
			(result) => result.ruleId === cursor && questionOf(result),
		);
		const target =
			cursor === undefined
				? nextOpen(order, openIds(asked), undefined, 1)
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
			shownOrder(results, program),
			openIds(asked),
			cursor,
			direction,
		);
		if (next === undefined)
			setNotice("No other question is waiting for an answer.");
		else setCursor(next);
	}

	/** Copy `text`, or show it to copy by hand when the browser did not allow it. */
	async function copyOrShow(label: string, text: string, done: string) {
		if (await copyText(text)) {
			setHandCopy(undefined);
			setNotice(done);
		} else {
			setHandCopy({ label, text });
			setNotice(
				`The browser did not allow copying. The ${label.toLowerCase()} is below, to select and copy by hand.`,
			);
		}
	}

	async function copyComment() {
		if (current.status !== "done") return;
		await copyOrShow(
			"Review comment",
			reviewComment(current.report),
			"The review comment is copied.",
		);
	}

	/** A starting README is offered when a README rule failed or warned. The engine is loaded once there is a result; the code that writes the README is fetched when it is asked for. */
	const skeletonWanted =
		current.status === "done" &&
		loadedEngine().readmeSkeletonWanted(current.report.results);

	async function copySkeleton() {
		if (current.status !== "done") return;
		let skeleton: string | undefined;
		try {
			skeleton = await loadedEngine().readmeSkeleton(
				current.facts,
				current.report.results,
			);
		} catch (error) {
			if (!(error instanceof EngineLoadError)) throw error;
			setNotice(
				"The code that writes the starting README could not be loaded. Check your connection, then press the button again.",
			);
			return;
		}
		if (skeleton === undefined) return;
		await copyOrShow(
			"Starting README",
			skeleton,
			"The starting README is copied. Replace each [bracketed part] with your own words, then check it again.",
		);
	}

	/** A link that fills the form with the project that was checked, for someone else to open. */
	async function copyLink() {
		if (current.status !== "done") return;
		const link = formLink(
			current.submission,
			`${location.origin}${location.pathname}`,
		);
		await copyOrShow(
			"Link",
			link,
			"The link is copied. Whoever opens it finds the form filled in and presses Check.",
		);
	}

	function downloadReport() {
		if (current.status !== "done") return;
		const name = reportFilename(current.submission);
		downloadText(name, toJson(current.report));
		setNotice(`The report is downloaded as ${name}.`);
	}

	/** The answers given for the project on view, as the file that the command line's `--answers` reads. */
	const answersGiven =
		current.status === "done"
			? (store.answers.value[submissionKey(current.submission)] ?? {})
			: {};

	function downloadAnswers() {
		if (current.status !== "done") return;
		const name = answersFilename(current.submission);
		downloadText(name, answersFile(answersGiven));
		setNotice(
			`Your answers are downloaded as ${name}. The command line reads them with --answers ${name}.`,
		);
	}

	useShortcuts((key, event) => {
		if (key === "?") return setHelpOpen((open) => !open);
		if (key === "Escape") return setHelpOpen(false);
		if (key === "/") {
			event.preventDefault();
			return document.getElementById("code-url")?.focus();
		}
		if (current.status !== "done") return;
		const order = shownOrder(results, program);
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
	const waiting = openIds(asked).size;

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
				now={now}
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
					: current.status === "done" && store.repeated.value
						? "GitHub keeps each answer for a minute, so this may still show the project as it was a moment ago. If you have just pushed a change, wait a minute and press Check again."
						: linked && current.status === "idle"
							? "The form is filled in from a link. Press Check to check the project."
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
					<SinceSlot since={store.since.value} />
					<div class="actions">
						<button
							type="button"
							aria-keyshortcuts="c"
							onClick={() => void copyComment()}
						>
							Copy review comment
						</button>
						{skeletonWanted ? (
							<button type="button" onClick={() => void copySkeleton()}>
								Copy a starting README
							</button>
						) : null}
						<button type="button" onClick={() => void copyLink()}>
							Copy link to this check
						</button>
						<button type="button" onClick={downloadReport}>
							Download JSON
						</button>
						{Object.keys(answersGiven).length > 0 ? (
							<button type="button" onClick={downloadAnswers}>
								Download answers for the command line
							</button>
						) : null}
						<button type="button" onClick={() => window.print()}>
							Print or save as PDF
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
							{handCopy.label}
							<textarea
								readOnly
								rows={handCopy.label === "Link" ? 3 : 10}
								value={handCopy.text}
							/>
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
						<ProgramSection
							program={current.report.program}
							checkedAt={current.report.generatedAt}
							cursor={cursor}
							onAnswer={(ruleId, answer) => answerRule(ruleId, answer, false)}
						/>
					) : null}
				</>
			) : null}
		</>
	);
}
