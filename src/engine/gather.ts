import { classifyUrl } from "../analyse/classify.ts";
import { projectKey } from "../analyse/project-key.ts";
import { summariseReadme } from "../analyse/readme.ts";
import { manifestsToRead, treeRoles } from "../analyse/tree.ts";
import { detectType } from "../analyse/type.ts";
import { parseCodeUrl } from "../analyse/url.ts";
import { githubClient } from "../fetch/github.ts";
import { providerFor } from "../fetch/providers.ts";
import type { Transport } from "../fetch/transport.ts";
import type { BatchFacts } from "../model/batch.ts";
import { endOfDay } from "../model/calendar-date.ts";
import type { CodeRepo } from "../model/code-url.ts";
import type { Fact, FactKey, Why } from "../model/fact.ts";
import type { Facts, ReadmeFacts, TypeFacts } from "../model/facts.ts";
import type {
	FileTexts,
	ReadmeText,
	RepoFacts,
	TreeFacts,
} from "../model/github.ts";
import { onceLoaded } from "../model/once-loaded.ts";
import type { ProgramPack } from "../model/program.ts";
import type { ProjectType } from "../model/project-type.ts";
import type { Submission } from "../model/submission.ts";
import type { UrlClass } from "../model/url.ts";
import { type ExtraReads, extraReads } from "./estimate.ts";
import { readChanges, readSince } from "./gather-changes.ts";
import { readDocsFiles } from "./gather-docs.ts";
import { readItchListing } from "./gather-itch.ts";
import { readLicenseFile } from "./gather-license.ts";
import { playableFacts, readProbe } from "./gather-playable.ts";
import { readReadmePictures } from "./gather-readme-pictures.ts";
import { readRegistry } from "./gather-registry.ts";
import { readScreenshot } from "./gather-screenshot.ts";
import { readStandings } from "./gather-standing.ts";
import { readSubmodules } from "./gather-submodules.ts";
import { neededFacts } from "./plan.ts";
import { limiter } from "./pool.ts";
import { afterRepository, at, type Reader, read } from "./reader.ts";
import { unavailable } from "./unavailable.ts";

export type GatherOptions = {
	/** The clock, for `readAt`; tests fix it. */
	now?: () => Date;
	/** How many reads run at once. The command line uses 3, the browser 2. */
	concurrency?: number;
	/** Whether the transport sends a GitHub token. The report says so; the token itself never gets here. */
	hasToken?: boolean;
	/** Where this submission sits in a batch: the facts keep it for the duplicate rules. */
	batch?: BatchFacts;
	/**
	 * The facts of an earlier check. When it was of the same project (the same repository, Playable
	 * URL and screenshot link), what it read from GitHub and the type allows is taken from it instead
	 * of being asked again: the repository, its tree, README and languages when all were read, and
	 * each later fact that was read and that the chosen types still need. The caller decides that the
	 * facts are fresh enough, which they are not for a person who has just edited the repository; the
	 * result is the same as a check from nothing. Reads from other sites are made again.
	 */
	previous?: Facts;
	/** The program whose rules are checked as well as the universal ones: what they ask for (the HTML pages, for a rule about what they hold) is read too. */
	program?: ProgramPack;
	/**
	 * Called as soon as the project's types are known, before the reads they decide: the checks those
	 * types need can be fetched while the rest of the facts are.
	 */
	onTypes?: (types: readonly ProjectType[]) => void;
};

const defaultConcurrency = 3;

/** The reader of a library's entry files is a file of its own, fetched the first time a command line tool or a library is checked. */
const entryReader = onceLoaded(() => import("./gather-entry.ts"));
/** The reader of a hardware project's files is one too, fetched the first time a hardware project is checked. */
const hardwareReader = onceLoaded(() => import("./gather-hardware.ts"));
/** And the reader of the HTML pages, fetched the first time a program with a rule about what the pages hold is chosen. */
const pagesReader = onceLoaded(() => import("./gather-pages.ts"));

type RepositoryFacts = Required<
	Pick<Facts, "repo" | "tree" | "files" | "readme" | "languages">
>;
type TypeBoundFacts = Pick<
	Facts,
	| "commits"
	| "changes"
	| "since"
	| "releases"
	| "pull"
	| "pullFiles"
	| "submodules"
	| "entry"
	| "docs"
	| "pages"
	| "hardware"
	| "licenseText"
>;

/** The repository, tree, README and languages of an earlier check, when every one of them was read. */
function earlierRepository(
	earlier: Facts | undefined,
): RepositoryFacts | undefined {
	const { repo, tree, files, readme, languages } = earlier ?? {};
	return repo?.ok && tree?.ok && files?.ok && readme?.ok && languages?.ok
		? { repo, tree, files, readme, languages }
		: undefined;
}

type TypeBoundKey = keyof TypeBoundFacts;

/** The type-bound facts the chosen types make a check read: what `readByType` reads, as keys. */
function wantedTypeBound(
	needed: ReadonlySet<FactKey>,
	reads: ExtraReads,
): TypeBoundKey[] {
	const wanted: [boolean, TypeBoundKey[]][] = [
		[needed.has("commits"), ["commits"]],
		[reads.changes, ["changes"]],
		[reads.releases, ["releases"]],
		[reads.pull, ["pull", "pullFiles"]],
		[needed.has("entry"), ["entry"]],
		[needed.has("docs"), ["docs"]],
		[needed.has("pages"), ["pages"]],
		[needed.has("hardware"), ["hardware"]],
		[needed.has("licenseText"), ["licenseText"]],
		[needed.has("submodules"), ["submodules"]],
	];
	return wanted.flatMap(([read, keys]) => (read ? keys : []));
}

function earlierTypeBound(
	earlier: Facts | undefined,
	wanted: readonly TypeBoundKey[],
): TypeBoundFacts {
	const kept: TypeBoundFacts = {};
	if (earlier === undefined) return kept;
	for (const key of wanted) {
		const fact = earlier[key];
		if (fact?.ok) Object.assign(kept, { [key]: fact });
	}
	// A pull request and its files are read together: one without the other is read again.
	if (kept.pull === undefined || kept.pullFiles === undefined) {
		delete kept.pull;
		delete kept.pullFiles;
	}
	// The files of the newest commits that a rate limit cut short are read again, not taken as complete.
	if (kept.changes?.ok && kept.changes.value.stopped) delete kept.changes;
	return kept;
}

function readValue<T>(fact: Fact<T>): T | undefined {
	return fact.ok ? fact.value : undefined;
}

function withSummary(fact: Fact<ReadmeText>): Fact<ReadmeFacts> {
	if (!fact.ok) return fact;
	const value = { ...fact.value, summary: summariseReadme(fact.value.text) };
	return { ok: true, value, source: fact.source };
}

function repositoryUnavailable(
	reader: Reader,
	why: Why,
	url: string,
): RepositoryFacts {
	const gone = <T>(label: string) =>
		unavailable<T>(why, at(label, url), reader.now);
	return {
		repo: gone("GitHub repository"),
		tree: gone("Files in the repository"),
		files: gone("Selected files"),
		readme: gone("README"),
		languages: gone("Languages"),
	};
}

async function readManifests(
	reader: Reader,
	repo: RepoFacts,
	tree: Fact<TreeFacts>,
): Promise<Fact<FileTexts>> {
	const here = at("Selected files", repo.htmlUrl);
	if (!tree.ok) return unavailable(tree.why, here, reader.now);
	const paths = manifestsToRead(treeRoles(tree.value));
	return read(reader, here, () =>
		reader.host.getFileTexts(repo.owner, repo.name, repo.defaultBranch, paths),
	);
}

/** Step 1: the repository, then its tree, README and languages together, then the manifests the tree names. */
async function readRepository(
	reader: Reader,
	ref: CodeRepo,
): Promise<RepositoryFacts> {
	const repo = await read(reader, at("GitHub repository", ref.url), () =>
		reader.host.getRepo(ref.owner, ref.name),
	);
	if (!repo.ok) return repositoryUnavailable(reader, repo.why, ref.url);
	const { owner, name, defaultBranch, htmlUrl } = repo.value;
	const [tree, readme, languages] = await Promise.all([
		read(reader, at("Files in the repository", htmlUrl), () =>
			reader.host.getTree(owner, name, defaultBranch),
		),
		read(reader, at("README", htmlUrl), async () =>
			withSummary(await reader.host.getReadme(owner, name, defaultBranch)),
		),
		read(reader, at("Languages", htmlUrl), () =>
			reader.host.getLanguages(owner, name),
		),
	]);
	const files = await readManifests(reader, repo.value, tree);
	return { repo, tree, files, readme, languages };
}

function detectTypes(
	submission: Submission,
	playable: UrlClass,
	pull: number | undefined,
	facts: RepositoryFacts,
): TypeFacts {
	const readme = readValue(facts.readme);
	const detection = detectType({
		playable,
		...(pull === undefined ? {} : { pull }),
		repo: readValue(facts.repo),
		tree: readValue(facts.tree),
		languages: readValue(facts.languages),
		files: readValue(facts.files),
		readmeText: readme?.text,
		readme: readme?.summary,
	});
	const chosen = submission.types ?? [];
	const overridden = chosen.length > 0;
	return {
		detected: detection.types,
		chosen: overridden ? chosen : detection.types,
		overridden,
		signals: detection.signals,
		confidence: detection.confidence,
	};
}

async function readPull(
	reader: Reader,
	repo: Fact<RepoFacts>,
	codeUrl: string,
	number: number | undefined,
): Promise<Pick<Facts, "pull" | "pullFiles">> {
	if (number === undefined) {
		const why: Why = {
			reason: "invalid-link",
			detail: "the Code URL is not a link to a pull request",
		};
		return {
			pull: unavailable(why, at("Pull request", codeUrl), reader.now),
			pullFiles: unavailable(why, at("Files changed", codeUrl), reader.now),
		};
	}
	const [pull, pullFiles] = await Promise.all([
		afterRepository(reader, repo, "Pull request", (found) =>
			reader.github.getPull(found.owner, found.name, number),
		),
		afterRepository(reader, repo, "Files changed", (found) =>
			reader.github.getPullFiles(found.owner, found.name, number),
		),
	]);
	return { pull, pullFiles };
}

/** Step 2: what the project's type decides is worth reading: the commit history, releases, the pull request, submodules. */
async function readByType(
	reader: Reader,
	submission: Submission,
	pull: number | undefined,
	repository: RepositoryFacts,
	types: TypeFacts,
	program: ProgramPack | undefined,
	earlier?: Facts,
): Promise<TypeBoundFacts> {
	const repo = repository.repo;
	const needed = neededFacts(types.chosen, program);
	const reads = extraReads(submission, types.chosen);
	const jobs: Promise<TypeBoundFacts>[] = [];
	const kept = earlierTypeBound(earlier, wantedTypeBound(needed, reads));
	const date = submission.previousSubmissionDate;
	// What an earlier check read is for the date it was asked about: another date is read again.
	const earlierSince = earlier?.since;
	const keptSince =
		reads.since &&
		date !== undefined &&
		earlierSince?.ok &&
		earlierSince.value.cut === endOfDay(date)
			? earlierSince
			: undefined;
	const commits =
		needed.has("commits") && !kept.commits
			? afterRepository(reader, repo, "Commit history", (found) =>
					reader.host.getCommitFacts(found.owner, found.name),
				)
			: undefined;
	if (commits) jobs.push(commits.then((fact) => ({ commits: fact })));
	// The files of the newest commits are asked once the list of commits is there, behind the other
	// reads that are already queued, so the rate limit stops these before it stops anything else.
	const listed = kept.commits ? Promise.resolve(kept.commits) : commits;
	if (reads.changes && !kept.changes && listed) {
		jobs.push(
			listed
				.then((fact) => readChanges(reader, repo, fact))
				.then((changes) => ({ changes })),
		);
	}
	if (reads.since && date !== undefined && !keptSince) {
		jobs.push(readSince(reader, repo, date).then((since) => ({ since })));
	}
	if (reads.releases && !kept.releases) {
		jobs.push(
			afterRepository(reader, repo, "Releases", (found) =>
				reader.host.getReleases(found.owner, found.name),
			).then((releases) => ({ releases })),
		);
	}
	if (reads.pull && !kept.pull) {
		jobs.push(readPull(reader, repo, submission.codeUrl, pull));
	}
	if (needed.has("entry") && !kept.entry) {
		jobs.push(
			entryReader
				.load()
				.then(({ readEntryFiles }) => readEntryFiles(reader, repository))
				.then((entry) => ({ entry })),
		);
	}
	if (needed.has("docs") && !kept.docs) {
		jobs.push(readDocsFiles(reader, repository).then((docs) => ({ docs })));
	}
	if (needed.has("pages") && !kept.pages) {
		jobs.push(
			pagesReader
				.load()
				.then(({ readPages }) => readPages(reader, repository))
				.then((pages) => ({ pages })),
		);
	}
	if (needed.has("hardware") && !kept.hardware) {
		jobs.push(
			hardwareReader
				.load()
				.then(({ readHardwareFiles }) => readHardwareFiles(reader, repository))
				.then((hardware) => ({ hardware })),
		);
	}
	if (needed.has("licenseText") && !kept.licenseText) {
		jobs.push(
			readLicenseFile(reader, repository).then((licenseText) => ({
				licenseText,
			})),
		);
	}
	if (needed.has("submodules") && !kept.submodules) {
		jobs.push(
			readSubmodules(reader, repo, repository.tree).then((submodules) => ({
				submodules,
			})),
		);
	}
	return Object.assign(
		{},
		kept,
		keptSince ? { since: keptSince } : {},
		...(await Promise.all(jobs)),
	);
}

/**
 * A read that is started now and awaited later. If something throws in between, nothing would listen
 * to it any more, and a failure of its own would end the process as an unhandled rejection; this
 * marks it handled, and a later `await` still sees the failure.
 */
function started<T>(read: Promise<T>): Promise<T> {
	read.catch(() => undefined);
	return read;
}

const notAGithubRepository = (code: Facts["code"]): Why =>
	code.ok
		? { reason: "unsupported-host", host: code.value.host }
		: {
				reason: "invalid-link",
				detail: `the Code URL is not a repository link (${code.problem})`,
			};

/**
 * Read what the rules need about one submission, and nothing else: normalise and classify the
 * links, read the repository, detect the project type, then read what that type needs. The
 * Playable URL is probed beside the repository reads (and its page read once the types say a rule
 * wants it), the screenshot is loaded, and the registry of a package, add-on, mod or image is asked
 * when a rule that applies needs it (and, in a browser, itch.io's public data for an itch.io game;
 * and TestFlight, the App Store, Google Play or Discord about a link of theirs); those reads are
 * not GitHub's, so the rate limit neither stops them nor counts them.
 * Every failure becomes an unavailable fact with its reason; nothing throws and nothing is skipped
 * silently, except that the client of a host other than GitHub is a file fetched when needed, and
 * one that cannot be fetched is an `EngineLoadError`. After GitHub's rate limit is reached no
 * further GitHub request is sent.
 */
export async function gather(
	submission: Submission,
	transport: Transport,
	options: GatherOptions = {},
): Promise<Facts> {
	const now = options.now ?? (() => new Date());
	const code = parseCodeUrl(submission.codeUrl);
	const github = githubClient(transport, { now });
	const host = await providerFor(code, github, transport, { now });
	const reader: Reader = {
		github,
		// A Code URL on a host with no client reads no repository, so this one is never asked.
		host: host ?? github,
		transport,
		run: limiter(options.concurrency ?? defaultConcurrency),
		now,
		stopped: {},
	};
	const playableLink = classifyUrl(submission.playableUrl);
	const ref = host !== undefined && code.ok ? code.value : undefined;
	// The Playable URL's own site and the screenshot are asked at once, beside the GitHub reads: they
	// cost no GitHub quota. The screenshot rules apply to every type, so no type is needed to ask.
	const probing = started(readProbe(reader, submission));
	const screenshotting = neededFacts([]).has("screenshot")
		? started(readScreenshot(reader, submission))
		: undefined;
	const earlier =
		options.previous !== undefined &&
		projectKey(options.previous.submission) === projectKey(submission)
			? options.previous
			: undefined;
	const kept = ref ? earlierRepository(earlier) : undefined;
	// What was read from the repository's files (the type-bound facts, the README's pictures) is only
	// good beside the repository facts it was chosen from, so it is reused only when those are.
	const reused = kept === undefined ? undefined : earlier;
	const repository = ref
		? (kept ?? (await readRepository(reader, ref)))
		: repositoryUnavailable(
				reader,
				notAGithubRepository(code),
				submission.codeUrl,
			);
	const pull = ref?.pull;
	const types = detectTypes(submission, playableLink, pull, repository);
	options.onTypes?.(types.chosen);
	const [
		typeBound,
		playable,
		screenshot,
		readmePictures,
		registry,
		listing,
		standings,
	] = await Promise.all([
		readByType(
			reader,
			submission,
			pull,
			repository,
			types,
			options.program,
			reused,
		),
		playableFacts(
			reader,
			submission,
			probing,
			neededFacts(types.chosen).has("page"),
		),
		screenshotting,
		neededFacts(types.chosen).has("readmePictures")
			? reused?.readmePictures?.ok
				? reused.readmePictures
				: readReadmePictures(reader, repository.readme)
			: undefined,
		neededFacts(types.chosen).has("registry")
			? readRegistry(reader, submission, playableLink)
			: undefined,
		neededFacts(types.chosen).has("listing")
			? readItchListing(reader, playableLink)
			: undefined,
		neededFacts(types.chosen).has("standing")
			? readStandings(
					reader,
					submission,
					playableLink,
					repository.readme,
					types.chosen.includes("bot"),
				)
			: undefined,
	]);
	const rateLimit = reader.host.rateLimit() ?? reused?.rateLimit;
	return {
		submission,
		code,
		playableLink,
		...repository,
		...typeBound,
		...playable,
		...(screenshot === undefined ? {} : { screenshot }),
		...(registry === undefined ? {} : { registry }),
		...(listing === undefined ? {} : { listing }),
		...(standings === undefined ? {} : { standings }),
		...(readmePictures === undefined ? {} : { readmePictures }),
		...(options.batch === undefined ? {} : { batch: options.batch }),
		types,
		environment: {
			transport: transport.kind,
			hasToken: options.hasToken ?? false,
		},
		...(rateLimit === undefined ? {} : { rateLimit }),
		gatheredAt: now().toISOString(),
	};
}
