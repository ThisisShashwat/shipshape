// Synthetic: the facts of each case are made by hand.
import { describe, expect, it } from "vitest";
import { ruleById } from "../../catalogue/index.ts";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import type { Standing, StandingRead } from "../../model/standing.ts";
import { pageOf, runCheck } from "../playable-facts.ts";
import { failed, read, readmeOf, repoFacts, treeOf } from "../test-facts.ts";
import { botChecks } from "./bots.ts";

const run = (
	id: string,
	playableUrl: string,
	more: Partial<Facts> = {},
): Outcome =>
	runCheck(botChecks, id, playableUrl, ["bot"], {
		repo: read(repoFacts()),
		...more,
	});

const discord = (query: string) =>
	`https://discord.com/oauth2/authorize?${query}`;
const clientId = "123456789012345678";
const labelsOf = (outcome: Outcome) =>
	"evidence" in outcome ? outcome.evidence.map((item) => item.label) : [];
const questionLabels = (id: string) =>
	ruleById.get(id)?.question?.evidence ?? [];

describe("BOT-INVITE", () => {
	it("steps aside when there is no web link, and for the code (BOT-SELFHOST-EXCEPTION judges it)", () => {
		expect(run("BOT-INVITE", "").kind).toBe("notApplicable");
		expect(run("BOT-INVITE", "https://github.com/o/r").kind).toBe(
			"notApplicable",
		);
		expect(run("BOT-INVITE", "https://github.com/o/r/releases").kind).toBe(
			"notApplicable",
		);
	});

	describe("a Discord link", () => {
		it("asks, with the client id, scopes and permissions as evidence, for a good link", () => {
			const link = discord(
				`client_id=${clientId}&scope=bot%20applications.commands&permissions=8`,
			);
			const outcome = run("BOT-INVITE", link);
			expect(outcome).toMatchObject({
				kind: "needsPerson",
				evidence: [
					{
						value: `client id ${clientId}; scope bot applications.commands; permissions 8`,
						url: link,
					},
				],
			});
			expect(labelsOf(outcome)).toEqual(questionLabels("BOT-INVITE"));
		});

		it.each([
			["bot", "bot"],
			["applications.commands", "applications.commands"],
			["bot+applications.commands", "bot applications.commands"],
		])("accepts the scope %s", (scope, shown) => {
			expect(
				run("BOT-INVITE", discord(`client_id=${clientId}&scope=${scope}`)),
			).toMatchObject({
				kind: "needsPerson",
				evidence: [{ value: expect.stringContaining(`scope ${shown}`) }],
			});
		});

		it("warns in the question when the link holds only a client id", () => {
			expect(run("BOT-INVITE", discord(`client_id=${clientId}`))).toMatchObject(
				{
					kind: "needsPerson",
					summary: expect.stringContaining("only a client id"),
					evidence: [{ value: expect.stringContaining("scope none") }],
				},
			);
		});

		it.each([
			["a client id that is too short", "client_id=12345&scope=bot"],
			[
				"a client id that is not a number",
				"client_id=abcdefghijklmnopqr&scope=bot",
			],
			["a client id that is too long", `client_id=${clientId}000&scope=bot`],
			["no client id", "scope=bot"],
		])("is not met for %s", (_name, query) => {
			expect(run("BOT-INVITE", discord(query))).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("client id"),
			});
		});

		it("is not met for permissions that are not a number, and for a scope that adds no bot", () => {
			expect(
				run(
					"BOT-INVITE",
					discord(`client_id=${clientId}&scope=bot&permissions=admin`),
				),
			).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("not a whole number"),
			});
			expect(
				run("BOT-INVITE", discord(`client_id=${clientId}&scope=identify`)),
			).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining(
					"neither bot nor applications.commands",
				),
			});
		});
	});

	describe("a Slack link", () => {
		const slack = (query: string) =>
			`https://slack.com/oauth/v2/authorize?${query}`;

		it("asks for a link with a client id and scopes, and mentions distribution", () => {
			const outcome = run(
				"BOT-INVITE",
				slack("client_id=123456.7890123&scope=chat:write,commands"),
			);
			expect(outcome).toMatchObject({
				kind: "needsPerson",
				summary: expect.stringContaining("not distributed"),
				evidence: [
					{ value: "client id 123456.7890123; scope chat:write,commands" },
				],
			});
			expect(labelsOf(outcome)).toEqual(questionLabels("BOT-INVITE"));
		});

		it.each([
			"scope=chat:write",
			"client_id=123456.7890123",
			"client_id=notanid&scope=chat:write",
		])("is not met for %s", (query) => {
			expect(run("BOT-INVITE", slack(query)).kind).toBe("notMet");
		});
	});

	it.each([
		["https://discord.gg/AbCdEf", "an invite link"],
		["https://someone.github.io/bot/", "a web page on someone.github.io"],
		["https://www.npmjs.com/package/bot", "a package page"],
	])("is not met for %s", (link, described) => {
		expect(run("BOT-INVITE", link)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(described),
		});
	});
});

describe("BOT-TEST-SERVER", () => {
	const readme = (markdown: string) => ({ readme: readmeOf(markdown) });
	const home = "https://github.com/o/r";

	it("asks about a Discord invite in the README, with the invite as evidence", () => {
		const outcome = run(
			"BOT-TEST-SERVER",
			home,
			readme("# Bot\n\nJoin the [test server](https://discord.gg/AbCdEf).\n"),
		);
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			evidence: [
				{
					value: "a Discord server invite: https://discord.gg/AbCdEf",
					url: "https://discord.gg/AbCdEf",
				},
			],
		});
		expect(labelsOf(outcome)).toEqual(questionLabels("BOT-TEST-SERVER"));
	});

	it.each([
		["discord.com/invite", "https://discord.com/invite/AbCdEf"],
		[
			"a Slack workspace invite",
			"https://join.slack.com/t/team/shared_invite/zt-1-abc",
		],
		["a Slack channel link", "https://team.slack.com/archives/C0123456789"],
		[
			"a Slack channel link in a grid organization",
			"https://team.enterprise.slack.com/archives/C0123456789",
		],
		[
			"a Slack channel link from the Slack app",
			"https://app.slack.com/client/T0123456789/C0123456789",
		],
	])("finds %s", (_name, invite) => {
		expect(
			run("BOT-TEST-SERVER", home, readme(`# Bot\n\nTry it: ${invite}\n`)).kind,
		).toBe("needsPerson");
	});

	it("finds an invite in the description and on the Playable URL's page, and in the Playable URL itself", () => {
		const invite = "https://discord.gg/AbCdEf";
		expect(
			run("BOT-TEST-SERVER", home, {
				...readme("# Bot\n"),
				submission: {
					codeUrl: home,
					playableUrl: home,
					description: `A bot. Test it at ${invite}.`,
				},
			}).kind,
		).toBe("needsPerson");
		expect(
			run("BOT-TEST-SERVER", home, {
				...readme("# Bot\n"),
				page: read(pageOf({ links: [{ href: invite, text: "join" }] })),
			}).kind,
		).toBe("needsPerson");
		expect(run("BOT-TEST-SERVER", invite, readme("# Bot\n")).kind).toBe(
			"needsPerson",
		);
	});

	it("is not met when there is none, and does not count the bot's own install link", () => {
		expect(
			run(
				"BOT-TEST-SERVER",
				home,
				readme(
					`# Bot\n\n[Add the bot](https://discord.com/oauth2/authorize?client_id=${clientId}&scope=bot)\n`,
				),
			),
		).toMatchObject({
			kind: "notMet",
			evidence: [{ label: "The invite found", value: "none" }],
		});
	});

	it("is not met for a missing README, and unavailable for one that could not be read", () => {
		expect(
			run("BOT-TEST-SERVER", home, { readme: failed({ reason: "not-found" }) })
				.kind,
		).toBe("notMet");
		expect(
			run("BOT-TEST-SERVER", home, { readme: failed({ reason: "timeout" }) })
				.kind,
		).toBe("unavailable");
	});
});

describe("BOT-TEST-SERVER, with what Discord said", () => {
	const home = "https://github.com/o/r";
	const invite = (code: string) => `https://discord.gg/${code}`;
	const readme = (...codes: string[]) => ({
		readme: readmeOf(
			`# Bot\n\n${codes.map((code) => `[server](${invite(code)})`).join(" ")}\n`,
		),
	});
	const standing = (
		code: string,
		state: Standing["state"],
		said: string,
		more: Partial<Standing> = {},
	): StandingRead => ({
		link: invite(code),
		fact: read<Standing>({
			service: "discord-invite",
			link: invite(code),
			asked: "https://discord.com/api/v10/invites/x",
			state,
			said,
			...more,
		}),
	});

	it("is not met when the one invite is expired or unknown", () => {
		for (const [state, said] of [
			["closed", "Discord says: Invite is expired"],
			["missing", "Discord says: Unknown Invite"],
		] as const) {
			const outcome = run("BOT-TEST-SERVER", home, {
				...readme("AbCdEf"),
				standings: [standing("AbCdEf", state, said)],
			});
			expect(outcome).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("The invite does not work"),
				evidence: [
					{
						label: "The invite found",
						value: `a Discord server invite: ${invite("AbCdEf")} (${said})`,
						url: invite("AbCdEf"),
					},
				],
			});
		}
	});

	it("is not met when every one of several invites is gone, and says so in the plural", () => {
		expect(
			run("BOT-TEST-SERVER", home, {
				...readme("AAA", "BBB"),
				standings: [
					standing("AAA", "closed", "Discord says: Invite is expired"),
					standing("BBB", "missing", "Discord says: Unknown Invite"),
				],
			}),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("None of the invites works"),
		});
	});

	it("asks only whether the bot works when an invite is live, and shows when it ends", () => {
		const outcome = run("BOT-TEST-SERVER", home, {
			...readme("AbCdEf"),
			standings: [
				standing("AbCdEf", "open", "Discord shows the invite to Thing Club", {
					expires: "2027-01-09T18:55:58+00:00",
				}),
			],
		});
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary:
				"The invite works (Discord shows the invite to Thing Club). Does the bot work on that server?",
			evidence: [
				{
					label: "The invite found",
					value: `a Discord server invite: ${invite("AbCdEf")} (Discord shows the invite to Thing Club; it ends on 2027-01-09T18:55:58+00:00)`,
					url: invite("AbCdEf"),
				},
			],
		});
		expect(labelsOf(outcome)).toEqual(questionLabels("BOT-TEST-SERVER"));
	});

	it("asks about the live invite when another one is gone", () => {
		const outcome = run("BOT-TEST-SERVER", home, {
			...readme("AAA", "BBB"),
			standings: [
				standing("AAA", "closed", "Discord says: Invite is expired"),
				standing("BBB", "open", "Discord shows the invite to Thing Club"),
			],
		});
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			evidence: [{ url: invite("BBB") }],
		});
	});

	it("keeps the question as it was when Discord could not be read, saying why", () => {
		const outcome = run("BOT-TEST-SERVER", home, {
			...readme("AbCdEf"),
			standings: [
				{
					link: invite("AbCdEf"),
					fact: failed({ reason: "rate-limited", service: "Discord" }),
				},
			],
		});
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining(
				"An invite can expire, which shipshape cannot see",
			),
			evidence: [
				{
					value: expect.stringContaining(
						"not read (Discord's request limit is used up)",
					),
				},
			],
		});
	});

	it("asks when one invite is gone and another is a Slack link that was not read", () => {
		const slack = "https://join.slack.com/t/team/shared_invite/zt-1-abc";
		expect(
			run("BOT-TEST-SERVER", home, {
				readme: readmeOf(`# Bot\n\n${invite("AAA")} ${slack}\n`),
				standings: [
					standing("AAA", "closed", "Discord says: Invite is expired"),
				],
			}).kind,
		).toBe("needsPerson");
	});
});

describe("BOT-SELFHOST-EXCEPTION", () => {
	const repo = "https://github.com/o/r";

	it("steps aside for a bot that has an invite link, and when there is no link", () => {
		expect(run("BOT-SELFHOST-EXCEPTION", "").kind).toBe("notApplicable");
		expect(
			run("BOT-SELFHOST-EXCEPTION", discord(`client_id=${clientId}&scope=bot`))
				.kind,
		).toBe("notApplicable");
	});

	it("asks, with the self-host files and steps it found, in the order of its question", () => {
		const outcome = run("BOT-SELFHOST-EXCEPTION", repo, {
			readme: readmeOf(
				"# Bot\n\n## Self-hosting\n\n## Setup\n\n1. Copy the file\n2. Fill it in\n3. Run it\n",
			),
			tree: read(
				treeOf("Dockerfile", ".env.example", "scripts/setup.sh", "bot.py"),
			),
		});
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining("outside cost"),
			evidence: [
				{
					value:
						'the README section "Self-hosting"; Dockerfile; .env.example; the setup script scripts/setup.sh; 3 numbered setup steps',
				},
			],
		});
		expect(labelsOf(outcome)).toEqual(questionLabels("BOT-SELFHOST-EXCEPTION"));
	});

	it("asks, and says nothing was found, for a release with no self-host steps", () => {
		expect(
			run("BOT-SELFHOST-EXCEPTION", `${repo}/releases`, {
				readme: readmeOf("# Bot\n\nA bot.\n"),
				tree: read(treeOf("bot.py")),
			}),
		).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining("Nothing about self-hosting was found"),
			evidence: [{ value: "none" }],
		});
	});

	it("still asks when the README or the files could not be read", () => {
		expect(
			run("BOT-SELFHOST-EXCEPTION", repo, {
				readme: failed({ reason: "timeout" }),
				tree: failed({ reason: "timeout" }),
			}),
		).toMatchObject({ kind: "needsPerson", evidence: [{ value: "none" }] });
	});
});
