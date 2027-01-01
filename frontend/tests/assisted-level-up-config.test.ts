import { deepEqual } from "node:assert/strict";
import { test } from "node:test";
import { normalizeAssistedSettings } from "@/features/campaigns/assisted-level-up-config";
test("normalizes initial level with split progression active", () => {
	deepEqual(
		normalizeAssistedSettings(
			{ initialNex: 0, initialLevel: null },
			"level-nex",
		),
		{ initialNex: 0, initialLevel: 1 },
	);
	deepEqual(
		normalizeAssistedSettings(
			{ initialNex: 99, initialLevel: 20 },
			"level-nex",
		),
		{ initialNex: 99, initialLevel: 20 },
	);
});
test("traditional progression keeps valid NEX and removes level", () => {
	deepEqual(
		normalizeAssistedSettings({ initialNex: 99, initialLevel: 20 }, "nex"),
		{ initialNex: 99, initialLevel: null },
	);
	deepEqual(
		normalizeAssistedSettings({ initialNex: 0, initialLevel: 1 }, "nex"),
		{ initialNex: 5, initialLevel: null },
	);
});
test("disabled stays disabled, patent is incompatible", () => {
	deepEqual(normalizeAssistedSettings(null, "nex"), null);
	deepEqual(
		normalizeAssistedSettings({ initialNex: 5, initialLevel: null }, "patent"),
		null,
	);
});
