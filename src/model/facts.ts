import type { CodeUrlResult } from "./code-url.ts";
import type { DetectionConfidence, TypeSignal } from "./detection.ts";
import type { Fact } from "./fact.ts";
import type {
	CommitFacts,
	FileTexts,
	PullFacts,
	PullFiles,
	RateLimit,
	ReadmeText,
	ReleaseFacts,
	RepoFacts,
	Submodule,
	TreeFacts,
} from "./github.ts";
import type { ProjectType } from "./project-type.ts";
import type { ReadmeSummary } from "./readme.ts";
import type { Submission } from "./submission.ts";
import type { UrlClass } from "./url.ts";

/** The README as the rules read it: the text and what `summariseReadme` found in it. */
export type ReadmeFacts = ReadmeText & { summary: ReadmeSummary };

/** What kind of project this is: what shipshape detected, and what the checks will use. */
export type TypeFacts = {
	detected: ProjectType[];
	/** The person's own choice when there is one, otherwise the detected types. Empty means "not known". */
	chosen: ProjectType[];
	/** The person's choice replaced the detection. */
	overridden: boolean;
	signals: TypeSignal[];
	confidence: DetectionConfidence;
};

/**
 * Everything gathered about one submission, and nothing else: rules are pure functions of this.
 * A fact a rule needs is always present (read, or explained by a `Why`); one that no applicable
 * rule needs is left out. Facts with no reader yet (the Playable URL probe, the screenshot, the
 * registries) are added with the checks that use them.
 */
export type Facts = {
	submission: Submission;
	/** The Code URL read as a repository, or why it could not be. */
	code: CodeUrlResult;
	/** The Playable URL classified by its address alone, with no request. */
	playableLink: UrlClass;
	repo?: Fact<RepoFacts>;
	tree?: Fact<TreeFacts>;
	/** The text of the package manifests chosen from the tree. */
	files?: Fact<FileTexts>;
	readme?: Fact<ReadmeFacts>;
	languages?: Fact<Record<string, number>>;
	commits?: Fact<CommitFacts>;
	releases?: Fact<ReleaseFacts>;
	submodules?: Fact<Submodule[]>;
	/** For a contribution: the pull request and its changed files. */
	pull?: Fact<PullFacts>;
	pullFiles?: Fact<PullFiles>;
	types: TypeFacts;
	environment: { transport: "browser" | "node"; hasToken: boolean };
	/** The GitHub rate limit after the last request, when GitHub told. */
	rateLimit?: RateLimit;
	/** When the facts were gathered, an ISO time. */
	gatheredAt: string;
};
