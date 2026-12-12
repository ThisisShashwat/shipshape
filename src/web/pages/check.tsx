import { useEffect, useState } from "preact/hooks";
import { CheckFormView } from "../components/check-form.tsx";
import { ResultRow } from "../components/result-row.tsx";
import { VerdictBanner } from "../components/verdict-banner.tsx";
import { groupResults } from "../results.ts";
import type { CheckStore } from "../store.ts";

/** Check one project: the form, then the verdict and the results grouped by area. */
export function CheckPage({ store }: { store: CheckStore }) {
	const { form, state } = store;
	const [missingCodeUrl, setMissingCodeUrl] = useState(false);
	const current = state.value;

	// A keyboard user should land on the verdict when the check finishes, not stay on the button.
	useEffect(() => {
		if (current.status === "done") document.getElementById("verdict")?.focus();
	}, [current.status]);

	function submit() {
		const empty = form.value.codeUrl.trim() === "";
		setMissingCodeUrl(empty);
		if (!empty) void store.run();
	}

	const grouped =
		current.status === "done"
			? groupResults(current.report.results)
			: undefined;

	return (
		<>
			<CheckFormView
				form={form.value}
				running={current.status === "running"}
				missingCodeUrl={missingCodeUrl}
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
					Something went wrong that should not have: {current.message}. The
					check did not finish, so nothing below is a result. Please report it.
				</p>
			) : null}
			{current.status === "done" && grouped ? (
				<>
					<VerdictBanner report={current.report} />
					{grouped.groups.map((group) => (
						<section key={group.key} class="group">
							<h3>{group.title}</h3>
							<ul class="results">
								{group.results.map((result) => (
									<ResultRow key={result.ruleId} result={result} />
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
				</>
			) : null}
		</>
	);
}
