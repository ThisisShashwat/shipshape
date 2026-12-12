import { useState } from "preact/hooks";
import { appliesLabel, describeRules } from "../../catalogue/describe.ts";
import { rules } from "../../catalogue/index.ts";
import { citedPages } from "../../catalogue/sources.ts";
import type { RuleMeta } from "../../model/rule.ts";
import { useShortcuts } from "../keys.ts";
import { type RuleScope, ruleScopes, searchRules } from "../rules-view.ts";

/** One rule: its title and id, who it is for, how it is decided, the advice, the question and the pages it comes from. */
function RuleCard({ rule }: { rule: RuleMeta }) {
	return (
		<li class="result rule" id={`rule-${rule.id}`}>
			<h4>
				{rule.title} <code>{rule.id}</code>
			</h4>
			<p class="tags">
				<span class="tag">
					{rule.level === "required" ? "Required" : "Recommended"}
				</span>
				<span class="tag">
					{rule.mode === "assisted"
						? "Needs your answer"
						: "Decided from the project"}
				</span>
				<span class="tag">For: {appliesLabel(rule.appliesTo)}</span>
				{rule.milestone ? <span class="tag">Later version</span> : null}
				{rule.implementedBy ? (
					<span class="tag">Part of the verdict and the report</span>
				) : null}
			</p>
			{rule.question ? (
				<p class="summary">
					<strong>Question:</strong> {rule.question.text}
				</p>
			) : null}
			<p class="fix">
				<strong>How to fix it:</strong> {rule.fix}
			</p>
			<ul class="sources" aria-label={`Where ${rule.id} comes from`}>
				{citedPages(rule).map((page) => (
					<li key={`${page.url}${page.section ?? ""}`}>
						<a href={page.url} target="_blank" rel="noopener noreferrer">
							{page.title}
						</a>
						{page.section ? `, ${page.section}` : ""}
					</li>
				))}
			</ul>
		</li>
	);
}

/** Every rule of the catalogue, grouped as the guidelines are, with a search and a choice of version. It is the data the checks use. */
export function RulesPage() {
	const [query, setQuery] = useState("");
	const [scope, setScope] = useState<RuleScope>("all");
	const found = searchRules(rules, query, scope);

	useShortcuts((key, event) => {
		if (key !== "/") return;
		event.preventDefault();
		document.getElementById("search-rules")?.focus();
	});

	return (
		<div class="rules-page">
			<h2 id="page-title" tabIndex={-1}>
				Rules
			</h2>
			<p>
				Every requirement of Hack Club's You Ship, We Ship project submission
				guidelines that shipshape checks, written as a rule: who it is for,
				whether the project's own files decide it or you are asked, how to fix
				it, and the page of the guidelines it comes from. If these words and the
				guidelines disagree, the guidelines win.
			</p>
			<div class="row">
				<label>
					Search the rules
					<input
						id="search-rules"
						type="search"
						autoComplete="off"
						spellcheck={false}
						value={query}
						onInput={(event) => setQuery(event.currentTarget.value)}
					/>
				</label>
				<label>
					Show
					<select
						value={scope}
						onChange={(event) =>
							setScope(event.currentTarget.value as RuleScope)
						}
					>
						{ruleScopes.map((one) => (
							<option key={one.id} value={one.id}>
								{one.label}
							</option>
						))}
					</select>
				</label>
			</div>
			<p role="status" class="notice">
				{found.length} of {rules.length} rules
			</p>
			{describeRules(found).map((group) => (
				<section key={group.area} class="group">
					<h3>{group.title}</h3>
					<ul class="results">
						{group.rules.map((rule) => (
							<RuleCard key={rule.id} rule={rule} />
						))}
					</ul>
				</section>
			))}
		</div>
	);
}
