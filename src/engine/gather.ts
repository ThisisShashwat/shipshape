import { classifyUrl } from "../analyse/classify.ts";
import { summariseReadme } from "../analyse/readme.ts";
import { manifestsToRead, treeRoles } from "../analyse/tree.ts";
import { detectType } from "../analyse/type.ts";
import { parseCodeUrl } from "../analyse/url.ts";
import { githubClient } from "../fetch/github.ts";
import type { Transport } from "../fetch/transport.ts";
import type { BatchFacts } from "../model/batch.ts";
import type { CodeRepo } from "../model/code-url.ts";
import type { Fact, Why } from "../model/fact.ts";
import type { Facts, ReadmeFacts, TypeFacts } from "../model/facts.ts";
import type {
	FileTexts,
	ReadmeText,
	RepoFacts,
	TreeFacts,
} from "../model/github.ts";
import type { Submission } from "../model/submission.ts";
import type { UrlClass } from "../model/url.ts";
import { extraReads } from "./estimate.ts";
import { readDocsFiles } from "./gather-docs.ts";
import { readEntryFiles } from "./gather-entry.ts";
import { readHardwareFiles } from "./gather-hardware.ts";
import { readLicenseFile } from "./gather-license.ts";
import { playableFacts, readProbe } from "./gather-playable.ts";
import { readReadmePictures } from "./gather-readme-pictures.ts";
import { readRegistry } from "./gather-registry.ts";
import { readScreenshot } from "./gather-screenshot.ts";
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
};

const defaultConcurrency = 3;

type RepositoryFacts = Required<
	Pick<Facts, "repo" | "tree" | "files" | "readme" | "languages">
>;
type TypeBoundFacts = Pick<
	Facts,
	| "commits"
	| "releases"
	| "pull"
	| "pullFiles"
	| "submodules"
	| "entry"
	| "docs"
	| "hardware"
	| "licenseText"
>;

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
		reader.github.getFileTexts(
			repo.owner,
			repo.name,
			repo.defaultBranch,
			paths,
		),
	);
}

/** Step 1: the repository, then its tree, README and languages together, then the manifests the tree names. */
async function readRepository(
	reader: Reader,
	ref: CodeRepo,
): Promise<RepositoryFacts> {
	const repo = await read(reader, at("GitHub repository", ref.url), () =>
		reader.github.getRepo(ref.owner, ref.name),
	);
	if (!repo.ok) return repositoryUnavailable(reader, repo.why, ref.url);
	const { owner, name, defaultBranch, htmlUrl } = repo.value;
	const [tree, readme, languages] = await Promise.all([
		read(reader, at("Files in the repository", htmlUrl), () =>
			reader.github.getTree(owner, name, defaultBranch),
		),
		read(reader, at("README", htmlUrl), async () =>
			withSummary(await reader.github.getReadme(owner, name)),
		),
		read(reader, at("Languages", htmlUrl), () =>
			reader.github.getLanguages(owner, name),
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
): Promise<TypeBoundFacts> {
	const repo = repository.repo;
	const needed = neededFacts(types.chosen);
	const reads = extraReads(submission, types.chosen);
	const jobs: Promise<TypeBoundFacts>[] = [];
	if (needed.has("commits")) {
		jobs.push(
			afterRepository(reader, repo, "Commit history", (found) =>
				reader.github.getCommitFacts(found.owner, found.name),
			).then((commits) => ({ commits })),
		);
	}
	if (reads.releases) {
		jobs.push(
			afterRepository(reader, repo, "Releases", (found) =>
				reader.github.getReleases(found.owner, found.name),
			).then((releases) => ({ releases })),
		);
	}
	if (reads.pull) {
		jobs.push(readPull(reader, repo, submission.codeUrl, pull));
	}
	if (needed.has("entry")) {
		jobs.push(readEntryFiles(reader, repository).then((entry) => ({ entry })));
	}
	if (needed.has("docs")) {
		jobs.push(readDocsFiles(reader, repository).then((docs) => ({ docs })));
	}
	if (needed.has("hardware")) {
		jobs.push(
			readHardwareFiles(reader, repository).then((hardware) => ({ hardware })),
		);
	}
	if (needed.has("licenseText")) {
		jobs.push(
			readLicenseFile(reader, repository).then((licenseText) => ({
				licenseText,
			})),
		);
	}
	if (needed.has("submodules")) {
		jobs.push(
			readSubmodules(reader, repo, repository.tree).then((submodules) => ({
				submodules,
			})),
		);
	}
	return Object.assign({}, ...(await Promise.all(jobs)));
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
 * when a rule that applies needs it; those reads are not GitHub's, so the rate limit neither stops
 * them nor counts them.
 * Every failure becomes an unavailable fact with its reason; nothing throws and nothing is skipped
 * silently. After GitHub's rate limit is reached no further GitHub request is sent.
 */
export async function gather(
	submission: Submission,
	transport: Transport,
	options: GatherOptions = {},
): Promise<Facts> {
	const now = options.now ?? (() => new Date());
	const reader: Reader = {
		github: githubClient(transport, { now }),
		transport,
		run: limiter(options.concurrency ?? defaultConcurrency),
		now,
		stopped: {},
	};
	const code = parseCodeUrl(submission.codeUrl);
	const playableLink = classifyUrl(submission.playableUrl);
	const ref =
		code.ok && code.value.provider === "github" ? code.value : undefined;
	// The Playable URL's own site and the screenshot are asked at once, beside the GitHub reads: they
	// cost no GitHub quota. The screenshot rules apply to every type, so no type is needed to ask.
	const probing = started(readProbe(reader, submission));
	const screenshotting = neededFacts([]).has("screenshot")
		? started(readScreenshot(reader, submission))
		: undefined;
	const repository = ref
		? await readRepository(reader, ref)
		: repositoryUnavailable(
				reader,
				notAGithubRepository(code),
				submission.codeUrl,
			);
	const pull = ref?.pull;
	const types = detectTypes(submission, playableLink, pull, repository);
	const [typeBound, playable, screenshot, readmePictures, registry] =
		await Promise.all([
			readByType(reader, submission, pull, repository, types),
			playableFacts(
				reader,
				submission,
				probing,
				neededFacts(types.chosen).has("page"),
			),
			screenshotting,
			neededFacts(types.chosen).has("readmePictures")
				? readReadmePictures(reader, repository.readme)
				: undefined,
			neededFacts(types.chosen).has("registry")
				? readRegistry(reader, submission, playableLink)
				: undefined,
		]);
	const rateLimit = reader.github.rateLimit();
	return {
		submission,
		code,
		playableLink,
		...repository,
		...typeBound,
		...playable,
		...(screenshot === undefined ? {} : { screenshot }),
		...(registry === undefined ? {} : { registry }),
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
