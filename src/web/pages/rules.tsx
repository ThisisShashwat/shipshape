import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import {
	appliesLabel,
	describeRules,
	programStatusLabel,
} from "../../catalogue/describe.ts";
import { rules } from "../../catalogue/index.ts";
import { citedPages } from "../../catalogue/sources.ts";
import type { ProgramPack, ProgramRule } from "../../model/program.ts";
import type { RuleMeta } from "../../model/rule.ts";
import { useShortcuts } from "../keys.ts";
import { useOwnPacks } from "../own-packs.ts";
import { usePrograms } from "../programs.ts";
import {
	type RuleScope,
	ruleScopes,
	searchPrograms,
	searchRules,
} from "../rules-view.ts";

/** The choice between the rules of version 1 and those of later ones is only worth showing while some rule waits for a later version. */
const hasLaterRules = rules.some((rule) => rule.milestone !== undefined);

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

/** One rule of a program's pack: its title and id, who it is for, the advice, and the program's own words, with the page they are on. */
function ProgramRuleCard({
	pack,
	rule,
}: {
	pack: ProgramPack;
	rule: ProgramRule;
}) {
	return (
		<li class="result rule" id={`rule-${rule.id}`}>
			<h5>
				{rule.title} <code>{rule.id}</code>
			</h5>
			<p class="tags">
				<span class="tag">
					{rule.level === "required" ? "Required" : "Recommended"}
				</span>
				<span class="tag">Decided from the project</span>
				<span class="tag">For: {appliesLabel(rule.appliesTo)}</span>
				{rule.condition ? (
					<span class="tag">Only for {rule.condition.describes}</span>
				) : null}
			</p>
			<p class="summary">
				<strong>The page says:</strong> {rule.says}
			</p>
			<p class="fix">
				<strong>How to fix it:</strong> {rule.fix}
			</p>
			<ul class="sources" aria-label={`Where ${rule.id} comes from`}>
				<li>
					<a
						href={rule.page ?? pack.page}
						target="_blank"
						rel="noopener noreferrer"
					>
						{pack.name}'s page
					</a>
					, read {pack.readOn}
				</li>
			</ul>
		</li>
	);
}

/** Where the program stood in Hack Club's list of programs, and the day; a pack of a program that has ended says it stays. Nothing for a pack with no status. */
function ProgramStatus({ pack }: { pack: ProgramPack }) {
	const status = programStatusLabel(pack);
	if (!status) return null;
	return (
		<p class="small">
			The program: {status}.
			{pack.status === "ended"
				? " Its rules stay, for late reviews and resubmissions."
				: ""}
		</p>
	);
}

/** The rules programs add on top of the universal ones, each program under its name with the page its rules come from. */
function ProgramRules({
	packs,
	id,
	heading,
	children,
}: {
	packs: readonly ProgramPack[];
	id: string;
	heading: string;
	children: ComponentChildren;
}) {
	if (packs.length === 0) return null;
	return (
		<section class="group" aria-labelledby={id}>
			<h3 id={id}>{heading}</h3>
			<p>{children}</p>
			{packs.map((pack) => (
				<section key={pack.id} aria-labelledby={`program-${pack.id}`}>
					<h4 id={`program-${pack.id}`}>{pack.name}</h4>
					<ProgramStatus pack={pack} />
					<ul class="results">
						{pack.rules.map((rule) => (
							<ProgramRuleCard key={rule.id} pack={pack} rule={rule} />
						))}
					</ul>
				</section>
			))}
		</section>
	);
}

/** Every rule of the catalogue, grouped as the guidelines are, then the rules of programs, with a search and a choice of version. It is the data the checks use. */
export function RulesPage() {
	const [query, setQuery] = useState("");
	const [scope, setScope] = useState<RuleScope>("all");
	const programs = usePrograms();
	const { packs: own } = useOwnPacks();
	const found = searchRules(rules, query, scope);
	const foundPrograms = searchPrograms(programs, query, scope);
	const foundOwn = searchPrograms(own, query, scope);
	const programRules = [...foundPrograms, ...foundOwn].reduce(
		(sum, pack) => sum + pack.rules.length,
		0,
	);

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
				{hasLaterRules ? (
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
				) : null}
			</div>
			<p role="status" class="notice">
				{found.length} of {rules.length} rules
				{programRules > 0
					? `, and ${programRules} ${programRules === 1 ? "rule" : "rules"} of programs`
					: ""}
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
			<ProgramRules
				packs={foundPrograms}
				id="program-rules-heading"
				heading="Rules of programs"
			>
				A program often adds requirements of its own. Choose one on the Check or
				Queue page and its rules are checked as well, under its name. Each rule
				here carries the sentence of the program's page it comes from; if a page
				and this list disagree, the page wins.
			</ProgramRules>
			<ProgramRules
				packs={foundOwn}
				id="own-rules-heading"
				heading="Your packs"
			>
				The packs you made on the Packs page, kept in this browser. They are
				checked the same way once chosen, and nobody else sees them.
			</ProgramRules>
		</div>
	);
}
