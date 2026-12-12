import { classifyUrl } from "../analyse/classify.ts";
import { summariseReadme } from "../analyse/readme.ts";
import { manifestsToRead, treeRoles } from "../analyse/tree.ts";
import { detectType } from "../analyse/type.ts";
import { parseCodeUrl } from "../analyse/url.ts";
import { type GithubClient, githubClient } from "../fetch/github.ts";
import type { Transport } from "../fetch/transport.ts";
import type { CodeRepo } from "../model/code-url.ts";
import type { Fact, Why } from "../model/fact.ts";
import type { Facts, ReadmeFacts, TypeFacts } from "../model/facts.ts";
import type {
	FileTexts,
	RateLimit,
	ReadmeText,
	RepoFacts,
	TreeFacts,
} from "../model/github.ts";
import type { Submission } from "../model/submission.ts";
import type { UrlClass } from "../model/url.ts";
import { extraReads } from "./estimate.ts";
import { neededFacts } from "./plan.ts";
import { type Limiter, limiter } from "./pool.ts";
import { type FactLabel, unavailable } from "./unavailable.ts";

export type GatherOptions = {
	/** The clock, for `readAt`; tests fix it. */
	now?: () => Date;
	/** How many reads run at once. The command line uses 3, the browser 2. */
	concurrency?: number;
	/** Whether the transport sends a GitHub token. The report says so; the token itself never gets here. */
	hasToken?: boolean;
};

const defaultConcurrency = 3;

/** What every read needs: the client, the shared limit on parallel reads, the clock, and the rate-limit stop. */
type Reader = {
	github: GithubClient;
	run: Limiter;
	now: () => Date;
	/** Set once GitHub says the limit is used up: nothing more is asked after that. */
	stopped: { why?: Why };
};

type RepositoryFacts = Required<
	Pick<Facts, "repo" | "tree" | "files" | "readme" | "languages">
>;
type TypeBoundFacts = Pick<
	Facts,
	"commits" | "releases" | "pull" | "pullFiles"
>;

const at = (label: string, url: string): FactLabel => ({ label, url });

function readValue<T>(fact: Fact<T>): T | undefined {
	return fact.ok ? fact.value : undefined;
}

/** The rate limit as a reason, while it is still in force. */
function limitInForce(
	limit: RateLimit | undefined,
	now: Date,
): Why | undefined {
	if (!limit || limit.remaining > 0 || new Date(limit.resetAt) <= now) {
		return undefined;
	}
	return { reason: "rate-limited", resetAt: limit.resetAt };
}

/**
 * One read, under the shared limit on parallel reads. Once the rate limit is reached nothing more is
 * asked: the read is skipped and the fact says why, with the reset time.
 */
function read<T>(
	reader: Reader,
	label: FactLabel,
	ask: () => Promise<Fact<T>>,
): Promise<Fact<T>> {
	return reader.run(async () => {
		const stop =
			reader.stopped.why ??
			limitInForce(reader.github.rateLimit(), reader.now());
		if (stop) return unavailable(stop, label, reader.now);
		const fact = await ask();
		if (!fact.ok && fact.why.reason === "rate-limited") {
			reader.stopped.why = fact.why;
		}
		return fact;
	});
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

/** A read that needs the repository to have been read: if it was not, the fact carries the same reason. */
function afterRepository<T>(
	reader: Reader,
	repo: Fact<RepoFacts>,
	label: string,
	ask: (repo: RepoFacts) => Promise<Fact<T>>,
): Promise<Fact<T>> {
	if (!repo.ok) {
		const here = at(label, repo.source.url);
		return Promise.resolve(unavailable(repo.why, here, reader.now));
	}
	return read(reader, at(label, repo.value.htmlUrl), () => ask(repo.value));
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

/** Step 2: what the project's type decides is worth reading: the commit history, releases, the pull request. */
async function readByType(
	reader: Reader,
	submission: Submission,
	pull: number | undefined,
	repo: Fact<RepoFacts>,
	types: TypeFacts,
): Promise<TypeBoundFacts> {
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
	return Object.assign({}, ...(await Promise.all(jobs)));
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
 * links, read the repository, detect the project type, then read what that type needs. Every
 * failure becomes an unavailable fact with its reason; nothing throws and nothing is skipped
 * silently. After a rate limit is reached no further request is sent.
 */
export async function gather(
	submission: Submission,
	transport: Transport,
	options: GatherOptions = {},
): Promise<Facts> {
	const now = options.now ?? (() => new Date());
	const reader: Reader = {
		github: githubClient(transport, { now }),
		run: limiter(options.concurrency ?? defaultConcurrency),
		now,
		stopped: {},
	};
	const code = parseCodeUrl(submission.codeUrl);
	const playableLink = classifyUrl(submission.playableUrl);
	const ref =
		code.ok && code.value.provider === "github" ? code.value : undefined;
	const repository = ref
		? await readRepository(reader, ref)
		: repositoryUnavailable(
				reader,
				notAGithubRepository(code),
				submission.codeUrl,
			);
	const pull = ref?.pull;
	const types = detectTypes(submission, playableLink, pull, repository);
	const typeBound = await readByType(
		reader,
		submission,
		pull,
		repository.repo,
		types,
	);
	const rateLimit = reader.github.rateLimit();
	return {
		submission,
		code,
		playableLink,
		...repository,
		...typeBound,
		types,
		environment: {
			transport: transport.kind,
			hasToken: options.hasToken ?? false,
		},
		...(rateLimit === undefined ? {} : { rateLimit }),
		gatheredAt: now().toISOString(),
	};
}
