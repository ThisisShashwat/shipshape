import type { BatchFacts } from "./batch.ts";
import type { CodeUrlResult } from "./code-url.ts";
import type { DetectionConfidence, TypeSignal } from "./detection.ts";
import type { Fact } from "./fact.ts";
import type {
	CommitChanges,
	CommitFacts,
	FileTexts,
	PullFacts,
	PullFiles,
	RateLimit,
	ReadmeText,
	ReleaseFacts,
	RepoFacts,
	SinceFacts,
	Submodule,
	TreeFacts,
} from "./github.ts";
import type { ReadmePicture, ScreenshotFacts } from "./image.ts";
import type { ItchListing } from "./itch.ts";
import type { PageFacts, ProbeFacts } from "./playable.ts";
import type { ProjectType } from "./project-type.ts";
import type { ReadmeSummary } from "./readme.ts";
import type { RegistryFacts } from "./registry.ts";
import type { StandingRead } from "./standing.ts";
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
 * rule needs is left out.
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
	/** For a library: the text of its entry files, where its public names are declared. */
	entry?: Fact<FileTexts>;
	/** The text of a few Markdown files of the docs folder (none when there is no such folder), for the rules that look for a library's names or an extension's store links beyond the README. */
	docs?: Fact<FileTexts>;
	/** The text of the first few HTML pages, read only when the program chosen has a rule about what the pages hold (CSS or JavaScript). */
	pages?: Fact<FileTexts>;
	/** For a hardware project: the bill of materials, a KiCad schematic and a few firmware sources. A spreadsheet is named, with the reason it is not read. */
	hardware?: Fact<FileTexts>;
	/** The text of the license file, only when GitHub could not name the license (otherwise no files). */
	licenseText?: Fact<FileTexts>;
	readme?: Fact<ReadmeFacts>;
	languages?: Fact<Record<string, number>>;
	commits?: Fact<CommitFacts>;
	/** What the newest commits changed, file by file: the files of each of the newest few. */
	changes?: Fact<CommitChanges>;
	/** What changed after the earlier submission's date. Read only when the person gave a date. */
	since?: Fact<SinceFacts>;
	releases?: Fact<ReleaseFacts>;
	submodules?: Fact<Submodule[]>;
	/** What asking the Playable URL showed: status, redirects, timing. Not a GitHub read, so no rate limit stops it. */
	playable?: Fact<ProbeFacts>;
	/** The Playable URL's page: title, forms, links, text. Read only when a rule needs it, and only after a probe that could read. */
	page?: Fact<PageFacts>;
	/** For a link to an itch.io game, in a browser (which cannot read the page): what itch.io's public data for the game says, which a browser may read. Not a GitHub read either. */
	listing?: Fact<ItchListing>;
	/** What TestFlight, Apple's lookup, Google Play or Discord says about the Playable URL when it is their link, and about the Discord invites a bot's README and description give. Not a GitHub read either. */
	standings?: StandingRead[];
	/** What loading the screenshot link showed: the file's format, size and whether it moves. Not a GitHub read, so no rate limit stops it. */
	screenshot?: Fact<ScreenshotFacts>;
	/** What loading the first pictures the README shows from a web address showed. Not a GitHub read either. */
	readmePictures?: Fact<ReadmePicture[]>;
	/** What the registry of the Playable URL's package, add-on, mod or image said. Not a GitHub read either. */
	registry?: Fact<RegistryFacts>;
	/** For a contribution: the pull request and its changed files. */
	pull?: Fact<PullFacts>;
	pullFiles?: Fact<PullFiles>;
	/** Set when the submission was checked as one row of a batch. */
	batch?: BatchFacts;
	types: TypeFacts;
	environment: { transport: "browser" | "node"; hasToken: boolean };
	/** The GitHub rate limit after the last request, when GitHub told. */
	rateLimit?: RateLimit;
	/** When the facts were gathered, an ISO time. */
	gatheredAt: string;
};
