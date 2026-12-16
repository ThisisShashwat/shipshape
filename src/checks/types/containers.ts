import { isHacsRepository } from "../../analyse/home-assistant.ts";
import { treeRoles } from "../../analyse/tree.ts";
import { imageHosts, isService } from "../../catalogue/registry-services.ts";
import type { Outcome } from "../../model/outcome.ts";
import type { Check } from "../context.ts";
import { readInstall } from "../one-command-install.ts";
import { playableTarget, stepAside } from "../playable-url.ts";
import { question } from "../question.ts";
import { readReadme } from "../readme-read.ts";
import { list } from "../readme-text.ts";
import { gathered, unreadable } from "../unreadable.ts";
import { describeLink, labelOf, readRegistryFact } from "./registry.ts";

// DOCK-PUBLISHED

function dockerHubOutcome(facts: Parameters<Check>[0]["facts"]): Outcome {
	const read = readRegistryFact(facts);
	if ("stop" in read) return read.stop;
	const { registry } = read;
	const evidence = [
		{ label: "Host", value: "Docker Hub" },
		{
			label: "Docker Hub status",
			value: registry.found
				? `${registry.private ? "private" : "public"}${registry.listing ? `, ${registry.listing}` : ""}`
				: `no repository named ${registry.name} (a private one looks the same)`,
		},
	];
	if (!registry.found) {
		return {
			kind: "notMet",
			summary: `Docker Hub has no public image named ${registry.name}: push it, make it public, or correct the link.`,
			evidence,
		};
	}
	if (registry.private) {
		return {
			kind: "notMet",
			summary: `The Docker Hub repository ${registry.name} is private, so nobody else can pull it: make it public.`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary: `${registry.name} is a public image on Docker Hub.`,
		evidence,
	};
}

const dockPublished: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const { link, web } = target;
	const href = web.url.href;
	if (link.kind !== "store" || !isService(imageHosts, link.service)) {
		return {
			kind: "notMet",
			summary: `The Playable URL is ${describeLink(link, web.host)}, not an image on a registry: push the image to Docker Hub (or the GitHub Container Registry) and link its page.`,
			evidence: [{ label: "Playable URL", value: href, url: href }],
		};
	}
	if (link.service === "docker-hub") return dockerHubOutcome(facts);
	const label = labelOf(imageHosts, link);
	return question(
		`Is the image published, public and pullable from ${label}?`,
		[
			["Host", label],
			["Docker Hub status", `not applicable (${label} is not Docker Hub)`],
		],
		{ at: 0, address: href },
	);
};

// DOCK-DOCKERFILE

/** `docker run ...`, `docker compose up`, `docker-compose up`, and the same with podman. */
const containerStart =
	/^\s*(?:\$\s*)?(?:sudo\s+)?(?:docker|podman)(?:[- ]compose)?\s+(?:run|up)\b/;

const dockDockerfile: Check = ({ facts }) => {
	const tree = gathered(facts.tree, "The repository's files");
	if (!tree.ok) return unreadable("The repository's files", tree);
	if (
		!facts.types.chosen.includes("docker-image") &&
		isHacsRepository(tree.value)
	) {
		return {
			kind: "notApplicable",
			summary:
				"A repository for HACS is installed into Home Assistant, not run from a container, so there is no Dockerfile or run command to ask for.",
		};
	}
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const roles = treeRoles(tree.value).roles;
	const files = [...(roles.dockerfile ?? []), ...(roles.compose ?? [])];
	const commands = read.readme.summary.codeBlocks
		.flatMap((block) => block.text.split(/\r?\n/))
		.filter((line) => containerStart.test(line))
		.map((line) => line.trim());
	// A self-hosted project that is not itself an image is run by its installer: a one-command install is its run command.
	const installer = facts.types.chosen.includes("docker-image")
		? undefined
		: readInstall(facts).found;
	const runCommands =
		commands.length > 0 || installer === undefined ? commands : [installer];
	const evidence = [
		{
			label: "Dockerfile or compose file",
			value: files.length > 0 ? list(files) : "none",
		},
		{
			label: "Run command in the README",
			value: runCommands.length > 0 ? list(runCommands) : "none",
		},
	];
	if (files.length > 0 && runCommands.length > 0) {
		return {
			kind: "met",
			summary: `The repository has ${list(files, 2)} and the README shows how to run it (${runCommands[0]}).`,
			evidence,
		};
	}
	const missing = [
		...(files.length === 0 ? ["a Dockerfile or compose.yaml"] : []),
		...(runCommands.length === 0
			? ["a docker run or docker compose up command in the README"]
			: []),
	];
	return {
		kind: "notMet",
		summary: `The repository is missing ${missing.join(" and ")}.`,
		evidence,
	};
};

export const containerChecks: Record<string, Check> = {
	"DOCK-PUBLISHED": dockPublished,
	"DOCK-DOCKERFILE": dockDockerfile,
};
