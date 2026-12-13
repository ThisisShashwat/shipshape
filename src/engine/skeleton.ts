import { declaredPackages } from "../analyse/dependencies.ts";
import type { Facts } from "../model/facts.ts";
import type { FileTexts } from "../model/github.ts";
import type { Result } from "../model/outcome.ts";

/**
 * A starting README for a project whose README rules failed: only the sections the failed rules ask
 * for, with what shipshape knows filled in (the project's name, the languages and packages it
 * declares, the commands its manifest implies, the Playable URL) and a bracketed placeholder for
 * everything it does not. It never writes a claim about what the project does or looks like.
 */

/** The rules whose failure a skeleton answers (README rules, and the bill of materials rules of a hardware project, whose table can sit in the README), and the part of the README each one needs. */
const sectionOf: Record<string, Section> = {
	"README-WHAT": "intro",
	"README-SUBSTANCE": "intro",
	"README-IMAGE": "picture",
	"README-DEMO-LINK": "demo",
	"README-TECH": "tech",
	"HW-BOM": "bom",
	"HW-BOM-SPECIFIC": "bom",
	"HW-BOM-DETAILS": "bom",
	"README-SETUP": "setup",
	"README-RUN": "run",
};
/** A missing README, or one that is a starter's unchanged text, needs every part. */
const wholeReadme = ["README-PRESENT", "README-NOT-TEMPLATE"];

type Section = "intro" | "picture" | "demo" | "tech" | "bom" | "setup" | "run";
const sectionOrder: readonly Section[] = [
	"intro",
	"picture",
	"demo",
	"tech",
	"bom",
	"setup",
	"run",
];

const languagesShown = 3;
const packagesShown = 6;

const placeholder = (what: string) => `[${what}]`;

type Commands = { from: string; setup?: string; run?: string };

/** What a manifest at the top of the project implies: the conventional commands of its tool, checked by the maker. */
function commandsOf(files: FileTexts | undefined): Commands | undefined {
	const text = (name: string) => {
		const file = files?.[name];
		return file?.ok ? file.text : undefined;
	};
	const manifest = text("package.json");
	if (manifest !== undefined) {
		let scripts: Record<string, unknown> = {};
		try {
			const parsed = JSON.parse(manifest) as {
				scripts?: Record<string, unknown>;
			};
			scripts = parsed.scripts ?? {};
		} catch {
			// A manifest that is not JSON still says how to install.
		}
		const run =
			typeof scripts.start === "string"
				? "npm start"
				: typeof scripts.dev === "string"
					? "npm run dev"
					: undefined;
		return {
			from: "package.json",
			setup: "npm install",
			...(run ? { run } : {}),
		};
	}
	const others: [string, Omit<Commands, "from">][] = [
		["requirements.txt", { setup: "pip install -r requirements.txt" }],
		["pyproject.toml", { setup: "pip install ." }],
		["Cargo.toml", { setup: "cargo build", run: "cargo run" }],
		["go.mod", { setup: "go build", run: "go run ." }],
		["Gemfile", { setup: "bundle install" }],
		["composer.json", { setup: "composer install" }],
	];
	for (const [name, commands] of others) {
		if (text(name) !== undefined) return { from: name, ...commands };
	}
	return undefined;
}

function fenced(
	command: string | undefined,
	what: string,
	from?: string,
): string {
	const note =
		command && from ? `<!-- from ${from}: check that this is right -->\n` : "";
	return `${note}\`\`\`sh\n${command ?? placeholder(what)}\n\`\`\`\n`;
}

function techBullets(facts: Facts): string {
	const languages = facts.languages?.ok
		? Object.entries(facts.languages.value)
				.filter(([, size]) => size > 0)
				.sort((a, b) => b[1] - a[1])
				.slice(0, languagesShown)
				.map(([name]) => name)
		: [];
	const packages = facts.files?.ok
		? declaredPackages(facts.files.value).slice(0, packagesShown)
		: [];
	const bullets = [
		...languages.map((name) => `- ${name}`),
		...(packages.length > 0 ? [`- Packages: ${packages.join(", ")}`] : []),
	];
	return bullets.length > 0
		? bullets.join("\n")
		: `- ${placeholder("the languages and packages the project is made with")}`;
}

function sectionText(section: Section, facts: Facts): string {
	const name = facts.repo?.ok ? facts.repo.value.name : "your project";
	const commands = commandsOf(facts.files?.ok ? facts.files.value : undefined);
	switch (section) {
		case "intro":
			return `# ${name}\n\n${placeholder(`One or two sentences: what ${name} is and what it is for`)}\n`;
		case "picture":
			return `![Screenshot of ${name}](${placeholder("the path or link of a picture of the project")})\n`;
		case "demo": {
			const link = facts.submission.playableUrl.trim();
			return `Try it: ${link === "" ? placeholder("the link where someone can try it") : link}\n`;
		}
		case "tech":
			return `## Built with\n\n${techBullets(facts)}\n`;
		case "bom":
			return `## Bill of materials

| Part | Quantity | Price | Link |
| --- | --- | --- | --- |
| ${placeholder("the exact part: brand and model")} | ${placeholder("how many")} | ${placeholder("the price of one")} | ${placeholder("where to buy it")} |
`;
		case "setup":
			return `## Setup\n\n${fenced(commands?.setup, "the command that installs what the project needs", commands?.from)}`;
		case "run":
			return `## Run\n\n${fenced(commands?.run, "the command that starts the project", commands?.from)}`;
	}
}

/**
 * The skeleton for the README rules among `results` that failed or warned, or nothing when none did.
 * The facts are those the results were made from.
 */
export function readmeSkeleton(
	facts: Facts,
	results: readonly Result[],
): string | undefined {
	const failed = results
		.filter((result) => result.status === "fail" || result.status === "warn")
		.map((result) => result.ruleId);
	const whole = failed.some((id) => wholeReadme.includes(id));
	const wanted = new Set(
		failed.flatMap((id) => (id in sectionOf ? [sectionOf[id] as Section] : [])),
	);
	// A whole README needs every part but the bill of materials, which only a hardware rule asks for.
	const sections = sectionOrder.filter(
		(section) => wanted.has(section) || (whole && section !== "bom"),
	);
	if (sections.length === 0) return undefined;
	const lead =
		"<!-- A starting point from shipshape: replace each [bracketed part] with your own words, check the commands, then delete this comment. -->\n";
	return `${lead}\n${sections.map((section) => sectionText(section, facts)).join("\n")}`;
}
