import { appliesToTypes } from "../catalogue/applies.ts";
import { formNames } from "../catalogue/play-forms.ts";
import { acceptedFor } from "../checks/playable-link.ts";
import { playableTarget } from "../checks/playable-url.ts";
import type { Facts } from "../model/facts.ts";
import type { Outcome } from "../model/outcome.ts";
import type { RuleMeta } from "../model/rule.ts";

/**
 * A rule that judges the Playable URL as one type needs it (`judgesLink`) on a project that has two
 * types. The guidelines list the forms of link each type accepts and say nothing about a project that
 * is two things, so shipshape asks for one accepted form of any of the project's types: a Flutter app
 * with a hosted web build links that build, and a mobile rule about store links would otherwise fail
 * a link that is right for the web half. The rule steps aside, saying so, only when another chosen
 * type accepts the link's form and none of the rule's own types does; a link that no type accepts is
 * still judged (and failed) by the rule and by `PLAY-FORM`.
 */
export function hybridAside(rule: RuleMeta, facts: Facts): Outcome | undefined {
	const types = facts.types.chosen;
	if (rule.judgesLink !== true || types.length < 2) return undefined;
	const target = playableTarget(facts);
	if (target.kind !== "web") return undefined;
	const own = types.filter((type) => appliesToTypes(rule.appliesTo, [type]));
	const others = types.filter((type) => !own.includes(type));
	if (own.length === 0 || others.length === 0) return undefined;
	if (acceptedFor(own, target.link).accepted) return undefined;
	const accepting = others.filter(
		(type) => acceptedFor([type], target.link).accepted,
	);
	if (accepting.length === 0) return undefined;
	return {
		kind: "notApplicable",
		summary: `The Playable URL is ${formNames[target.link.kind]}, an accepted form for ${accepting.join(" and ")}. The project is also ${own.join(" and ")}, and one accepted form for any of its types is enough, so this rule, which judges the link for ${own.join(" and ")} alone, is set aside (PLAY-FORM judges the link).`,
	};
}
