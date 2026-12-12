import { findVideoLinks, type VideoLink } from "../analyse/video-links.ts";
import type { Facts } from "../model/facts.ts";
import type { Evidence, Outcome } from "../model/outcome.ts";
import type { Check } from "./context.ts";
import { counted, excerpt } from "./text.ts";
import { gathered, unreadable } from "./unreadable.ts";

type Reading = { videos: VideoLink[] } | { stop: Outcome };

/**
 * The demo videos a submission links, from the Playable URL, the README and the description. A README
 * that could not be read is a reason to stop only when nothing was found elsewhere: a video found in
 * the Playable URL is judged whatever the README says.
 */
function readVideos(facts: Facts): Reading {
	const readme = gathered(facts.readme, "The README");
	const videos = findVideoLinks({
		playableUrl: facts.submission.playableUrl,
		readmeLinks: readme.ok ? readme.value.summary.links : [],
		description: facts.submission.description ?? "",
	});
	if (videos.length === 0 && !readme.ok && readme.why.reason !== "not-found") {
		return { stop: unreadable("The README", readme) };
	}
	return { videos };
}

const noVideo: Outcome = {
	kind: "notApplicable",
	summary:
		"No demo video link was found in the Playable URL, the README or the description.",
};

const formatWords: Record<string, string> = {
	warn: "a format some devices cannot play without conversion",
	disallowed: "a format that some devices cannot play without conversion",
};

const where = (video: VideoLink) =>
	video.where === "Playable URL" ? "the Playable URL" : `the ${video.where}`;

/** What is wrong with a video link, or nothing: `fail` rules it out, `warn` is a doubt. */
function problemOf(
	video: VideoLink,
): { level: "fail" | "warn"; words: string } | undefined {
	if (video.basis === "drive") {
		return video.demo
			? {
					level: "fail",
					words: `a Google Drive link in ${where(video)}: it often does not play for a reviewer`,
				}
			: {
					level: "warn",
					words: `a Google Drive link in ${where(video)} that may be a video: Drive links often do not play for a reviewer`,
				};
	}
	if (video.format === "disallowed" || video.format === "warn") {
		return {
			level: video.format === "disallowed" ? "fail" : "warn",
			words: `a .${video.extension} file in ${where(video)}: ${formatWords[video.format]}`,
		};
	}
	return undefined;
}

const videoEvidence = (video: VideoLink, note: string): Evidence => ({
	label: `Video link in ${where(video)}`,
	value: `${excerpt(video.url)} (${note})`,
	url: video.url,
});

const hostVideoDisallowed: Check = ({ facts }) => {
	const read = readVideos(facts);
	if ("stop" in read) return read.stop;
	if (read.videos.length === 0) return noVideo;
	const problems = read.videos.flatMap((video) => {
		const problem = problemOf(video);
		return problem ? [{ video, ...problem }] : [];
	});
	const evidence = read.videos.map((video) => {
		const problem = problemOf(video);
		return videoEvidence(
			video,
			problem ? problem.words : "an allowed host and format",
		);
	});
	const failed = problems.filter((item) => item.level === "fail");
	if (failed.length > 0) {
		return {
			kind: "notMet",
			summary: `A demo video is ${failed[0]?.words}.${failed.length > 1 ? ` ${counted(failed.length - 1, "more link")} have the same trouble.` : ""}`,
			evidence,
		};
	}
	if (problems.length > 0) {
		return {
			kind: "borderline",
			summary: `A demo video may be a problem: ${problems[0]?.words}.`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary: `${counted(read.videos.length, "demo video link")} on an allowed host, in an allowed format.`,
		evidence,
	};
};

/** Why a video link is not on a host the guidelines name, or nothing when it is. */
function notPreferred(video: VideoLink): string | undefined {
	if (video.preferred) return undefined;
	if (video.basis === "expiring") {
		return `${video.host} (such links expire or need a sign-in, and may be gone before a reviewer looks)`;
	}
	if (video.basis === "drive") {
		return video.demo
			? "Google Drive (the guidelines do not allow it for a demo video)"
			: undefined;
	}
	const named = video.otherHost ?? video.host;
	return `${named} (it works, but the guidelines name YouTube, Vimeo, or an .mp4 on Hack Club's CDN or GitHub)`;
}

const hostVideoPreferred: Check = ({ facts }) => {
	const read = readVideos(facts);
	if ("stop" in read) return read.stop;
	const videos = read.videos.filter(
		(video) => video.basis !== "drive" || video.demo,
	);
	if (videos.length === 0) return noVideo;
	const evidence = videos.map((video) =>
		videoEvidence(video, notPreferred(video) ?? "a host the guidelines name"),
	);
	const worse = videos.flatMap((video) => {
		const words = notPreferred(video);
		return words ? [words] : [];
	});
	if (worse.length > 0) {
		return {
			kind: "notMet",
			summary: `A demo video link is not on a host the guidelines name: ${worse[0]}.${worse.length > 1 ? ` ${counted(worse.length - 1, "more link")} are not either.` : ""}`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary: `${counted(videos.length, "demo video link")} on a host the guidelines name.`,
		evidence,
	};
};

export const videoHostChecks: Record<string, Check> = {
	"HOST-VIDEO-DISALLOWED": hostVideoDisallowed,
	"HOST-VIDEO-PREFERRED": hostVideoPreferred,
};
