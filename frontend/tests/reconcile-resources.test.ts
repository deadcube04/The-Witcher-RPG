import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { reconcileResources } from "@/features/characters/ordem/reconcile-resources";
import type { OrdemData } from "@/shared/contracts/character-sheet";

type Resources = OrdemData["resources"];
type Resource = Resources["health"];

function resource(maximum: number, current: number, temporary = 0): Resource {
	return {
		maximum,
		current,
		baseMaximum: maximum - 2,
		maxAdjustment: 2,
		temporary,
	};
}

const empty: Resource = {
	maximum: 0,
	current: 0,
	baseMaximum: 0,
	maxAdjustment: 0,
	temporary: 0,
};

function resources(pdEnabled: boolean, stage: number): Resources {
	return {
		health: resource(20 + 5 * stage, 15 + 5 * stage),
		effort: pdEnabled
			? { ...empty }
			: resource(8 + 3 * stage, 6 + 3 * stage, 2),
		sanity: pdEnabled
			? { ...empty }
			: resource(15 + 4 * stage, 12 + 4 * stage, 1),
		determination: pdEnabled
			? resource(11 + 6 * stage, 9 + 6 * stage, 3)
			: null,
	};
}

for (const pdEnabled of [false, true]) {
	for (let stage = 0; stage < 19; stage++) {
		test(`reconcile level ${stage + 1}->${stage + 2} / PD=${pdEnabled}: no lost gain or spending`, () => {
			const previous = resources(pdEnabled, stage);
			const saved = resources(pdEnabled, stage + 1);
			const latest: Resources = {
				...previous,
				health: { ...previous.health, current: previous.health.current - 2 },
				effort: pdEnabled
					? previous.effort
					: { ...previous.effort, current: previous.effort.current - 1 },
				sanity: pdEnabled
					? previous.sanity
					: {
							...previous.sanity,
							current: previous.sanity.current - 1,
							temporary: 0,
						},
				determination: previous.determination
					? {
							...previous.determination,
							current: previous.determination.current - 1,
						}
					: null,
			};
			const result = reconcileResources(previous, saved, latest);
			deepEqual(result.health, {
				...saved.health,
				current: saved.health.current - 2,
			});
			deepEqual(
				result.effort,
				pdEnabled
					? saved.effort
					: { ...saved.effort, current: saved.effort.current - 1 },
			);
			deepEqual(
				result.sanity,
				pdEnabled
					? saved.sanity
					: {
							...saved.sanity,
							current: saved.sanity.current - 1,
							temporary: 0,
						},
			);
			deepEqual(
				result.determination,
				saved.determination
					? { ...saved.determination, current: saved.determination.current - 1 }
					: null,
			);
			deepEqual(reconcileResources(previous, saved, previous), saved);
			deepEqual(reconcileResources(result, result, { ...result }), result);
		});
	}
}

test("reconcile preserves manual maximum adjustment on a queued edit", () => {
	const previous = resources(false, 0);
	const saved = resources(false, 1);
	const latest = {
		...previous,
		health: { ...previous.health, maximum: 23, maxAdjustment: 5 },
	};
	const result = reconcileResources(previous, saved, latest);
	equal(result.health.maximum, 28);
	equal(result.health.baseMaximum, 23);
	equal(result.health.maxAdjustment, 5);
	equal(result.health.current, saved.health.current);
	deepEqual(result.effort, saved.effort);
});

test("reconcile caps non-health resources but preserves health above maximum", () => {
	const previous = resources(false, 0);
	const saved = resources(false, 1);
	const latest = {
		...previous,
		health: { ...previous.health, current: 30 },
		effort: { ...previous.effort, current: 100 },
		sanity: { ...previous.sanity, current: 100 },
	};
	const result = reconcileResources(previous, saved, latest);
	equal(result.health.current, 35);
	equal(result.effort.current, saved.effort.maximum);
	equal(result.sanity.current, saved.sanity.maximum);
});
