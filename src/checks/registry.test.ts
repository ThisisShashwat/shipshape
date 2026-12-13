import { afterEach, describe, expect, it, vi } from "vitest";
import { ruleById, rules } from "../catalogue/index.ts";
import { EngineLoadError } from "../model/once-loaded.ts";
import { projectTypes } from "../model/project-type.ts";
import { coreChecks, groupsFor, loadChecks, loadedChecks } from "./registry.ts";
import { checkGroups } from "./types/index.ts";

const checks = await loadChecks(projectTypes);

describe("the check registry", () => {
	it("holds a check only for a rule that is in the catalogue", () => {
		for (const id of checks.keys()) {
			expect(ruleById.has(id), `${id} has no rule`).toBe(true);
		}
	});

	// The honesty gate has ended: no rule of version 1 is left without a check, so a report can read
	// "ready". The rules of the verdict and the report are decided by the engine and the writers.
	it("holds a check for every rule of version 1 that is not decided by the engine or the report", () => {
		const unchecked = rules
			.filter((rule) => rule.implementedBy === undefined)
			.filter((rule) => rule.milestone === undefined)
			.filter((rule) => !checks.has(rule.id))
			.map((rule) => rule.id);
		expect(unchecked).toEqual([]);
	});

	it("holds no check for the rules the engine or the report decides, or for version 2 rules", () => {
		for (const id of checks.keys()) {
			const rule = ruleById.get(id);
			expect(rule?.implementedBy, `${id} is decided elsewhere`).toBeUndefined();
			expect(rule?.milestone, `${id} is for version 2`).toBeUndefined();
		}
	});
});

const hardware = checkGroups.find((group) => group.id === "hardware");
if (!hardware) throw new Error("the registry has no hardware group");

describe("a group of checks that is not there", () => {
	afterEach(() => vi.restoreAllMocks());

	it("makes loadedChecks throw for a project that needs it, so a missing check is never a rule that was decided, and not for one that does not", () => {
		vi.spyOn(hardware, "loaded").mockReturnValue(undefined);
		expect(() => loadedChecks(["hardware"])).toThrow(
			"The hardware checks have not been loaded: call loadChecks first",
		);
		expect(() => loadedChecks(["web-app", "cli"])).not.toThrow();
		expect(() => loadedChecks([])).not.toThrow();
	});

	it("makes loadChecks fail with the error the pages say as 'could not be loaded', and fetches the others that were asked for", async () => {
		const failure = new EngineLoadError(new Error("offline"));
		vi.spyOn(hardware, "load").mockRejectedValue(failure);
		await expect(loadChecks(["hardware", "cli"])).rejects.toBe(failure);
		await expect(loadChecks(["web-app"])).resolves.toBeInstanceOf(Map);
	});
});

describe("the groups of checks", () => {
	const groupIds = (types: Parameters<typeof groupsFor>[0]) =>
		groupsFor(types).map((group) => group.id);

	it("hold no check that is also a core check, and no two groups hold the same", () => {
		const seen = new Map<string, string>(
			Object.keys(coreChecks).map((id) => [id, "core"]),
		);
		for (const group of checkGroups) {
			for (const id of Object.keys(group.loaded() ?? {})) {
				expect(
					seen.has(id),
					`${id} is in ${group.id} and ${seen.get(id)}`,
				).toBe(false);
				seen.set(id, group.id);
			}
		}
		expect(seen.size).toBe(checks.size);
	});

	it("name exactly the project types that the rules of their checks apply to, so a file loads when a rule of it may run and not before", () => {
		for (const group of checkGroups) {
			const applies = new Set<string>();
			for (const id of Object.keys(group.loaded() ?? {})) {
				const appliesTo = ruleById.get(id)?.appliesTo ?? [];
				expect(
					Array.isArray(appliesTo),
					`${id} applies to every type: it belongs in the core checks`,
				).toBe(true);
				for (const type of appliesTo) applies.add(type);
			}
			expect([...group.types].sort(), group.id).toEqual([...applies].sort());
		}
	});

	it("are all loaded by now, because the whole registry was asked for", () => {
		for (const group of checkGroups) {
			expect(group.loaded(), group.id).toBeDefined();
		}
	});

	it("are needed by a project when one of its types is one of theirs, and by an unknown project not at all", () => {
		expect(groupIds([])).toEqual([]);
		expect(groupIds(["web-app"])).toEqual([]);
		expect(groupIds(["hardware"])).toEqual(["hardware"]);
		expect(groupIds(["cli"])).toEqual(["packages"]);
		expect(groupIds(["web-app", "mobile-app"])).toEqual(["apps"]);
		expect(groupIds(["library", "bot", "hardware"])).toEqual([
			"hardware",
			"packages",
			"platforms",
		]);
		expect(groupIds(projectTypes)).toEqual(checkGroups.map(({ id }) => id));
	});

	it("leave every type a check somewhere: the core checks and the groups of the type decide every rule that applies to it", () => {
		for (const type of projectTypes) {
			const available = loadedChecks([type]);
			for (const rule of rules) {
				if (rule.implementedBy !== undefined || rule.milestone !== undefined) {
					continue;
				}
				const applies =
					rule.appliesTo === "all" ||
					(rule.appliesTo === "software"
						? type !== "hardware"
						: rule.appliesTo.includes(type));
				if (applies) {
					expect(available.has(rule.id), `${rule.id} for ${type}`).toBe(true);
				}
			}
		}
	});
});
