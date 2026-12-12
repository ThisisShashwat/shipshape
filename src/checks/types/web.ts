import { protectionOfPage } from "../../analyse/protection.ts";
import { signInSign } from "../../analyse/sign-in.ts";
import { termsIn } from "../../analyse/words.ts";
import { mentionTerms } from "../../catalogue/readme-words.ts";
import { whyText } from "../../catalogue/why-text.ts";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import type { Check } from "../context.ts";
import { playableTarget, stepAside } from "../playable-url.ts";
import { question } from "../question.ts";
import { unreadableLanguageOf } from "../readme-language.ts";
import { readmeOf } from "../readme-text.ts";
import { gathered } from "../unreadable.ts";

// WEB-NO-LOGIN

/** Demo credentials the README and the description mention, by where they were found. */
function demoCredentials(facts: Facts): string[] {
	const readme = readmeOf(facts);
	const description = facts.submission.description ?? "";
	return [
		...termsIn(readme.text, mentionTerms.demoLogin).map(
			(term) => `${term} (README)`,
		),
		...termsIn(description, mentionTerms.demoLogin).map(
			(term) => `${term} (description)`,
		),
	];
}

/** What shows the app asks for a sign-in: a password field, a status of 401, a redirect to a sign-in page. */
function signInMarkers(facts: Facts): string[] {
	const probe = gathered(facts.playable, "The probe of the Playable URL");
	const page = gathered(facts.page, "The Playable URL's page");
	const markers: string[] = [];
	if (probe.ok && probe.value.readable) {
		const { status, url, redirects } = probe.value;
		if (status === 401) markers.push("status 401: it asks for a sign-in");
		const wall = [...redirects.slice(1).map((hop) => hop.url), url]
			.map(signInSign)
			.find((sign) => sign !== undefined);
		if (wall !== undefined && redirects.length > 0) {
			markers.push(`redirected to ${wall}`);
		}
	}
	if (page.ok && page.value.passwordFields > 0) {
		markers.push(
			page.value.passwordFields === 1
				? "a password field"
				: `${page.value.passwordFields} password fields`,
		);
	}
	return markers;
}

/**
 * Why the page is not the app's to read: a bot-protection page, or an answer with an error status
 * (an error page's form and words are the host's, not the app's: the gatherer does not read them).
 */
function pageNotSeen(facts: Facts): string {
	const probe = gathered(facts.playable, "The probe of the Playable URL");
	const page = gathered(facts.page, "The Playable URL's page");
	const signs = protectionOfPage(page);
	if (signs.length > 0) {
		return `a bot-protection page answered (${signs[0]}), so shipshape could not see the app itself`;
	}
	if (page.ok) return "the page could not be read here";
	const status = probe.ok && probe.value.readable ? probe.value.status : 0;
	return status >= 400
		? `the page answered with status ${status}, so shipshape could not see the app itself`
		: `the page could not be read (${whyText(page.why)})`;
}

const webNoLogin: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const demo = demoCredentials(facts);
	const demoText = demo.length > 0 ? demo.join("; ") : "none";
	const page = gathered(facts.page, "The Playable URL's page");
	const markers = signInMarkers(facts);
	// The probe alone can show a wall (a 401, a redirect to a sign-in page); a page that was not
	// read shows none, and an answer that is not the app's page says nothing about the app.
	const blocked = protectionOfPage(page).length > 0;
	if (blocked || (!page.ok && markers.length === 0)) {
		return question(
			"Does the app open without signing in, or are working demo login details given?",
			[
				["Sign-in markers found", pageNotSeen(facts)],
				["Demo credentials found", demoText],
			],
		);
	}
	const evidence: [string, string][] = [
		[
			"Sign-in markers found",
			markers.length > 0 ? markers.join("; ") : "none in the page's HTML",
		],
		["Demo credentials found", demoText],
	];
	const outcome = (kind: "met" | "notMet", summary: string): Outcome => ({
		kind,
		summary,
		evidence: evidence.map(([label, value]) => ({ label, value })),
	});
	if (markers.length === 0) {
		return outcome(
			"met",
			"The page's HTML shows no sign-in wall. (A page that builds its login with scripts can still ask for one: open the link to be sure.)",
		);
	}
	if (demo.length > 0) {
		return outcome(
			"met",
			`The app asks for a sign-in (${markers.join("; ")}) and demo login details are given: confirm that they work.`,
		);
	}
	// The demo-login words are English: a README in another language may give them in its own.
	return (
		unreadableLanguageOf(
			facts,
			"demo login details (a demo account, a test user, guest access)",
			evidence.map(([label, value]) => ({ label, value })),
		) ??
		outcome(
			"notMet",
			`The app asks for a sign-in (${markers.join("; ")}) and no demo login details are given in the README or the description. Reviewers cannot use their own accounts.`,
		)
	);
};

export const webChecks: Record<string, Check> = {
	"WEB-NO-LOGIN": webNoLogin,
};
