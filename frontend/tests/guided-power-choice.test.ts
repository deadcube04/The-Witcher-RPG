import { equal } from "node:assert/strict";
import { test } from "node:test";
import { requiresGuidedPowerChoice, isGuidedPowerProtected } from "@/features/characters/ordem/content/guided-power-choice";

test("guided progression blocks only new base class power acquisitions", () => {
	equal(requiresGuidedPowerChoice(true, { abilityType: "CLASS_POWER", selected: false }), true);
	equal(requiresGuidedPowerChoice(true, { abilityType: "CLASS_POWER_SHARED", selected: false }), true);
	equal(requiresGuidedPowerChoice(true, { abilityType: "CLASS_POWER", selected: true }), false);
	equal(requiresGuidedPowerChoice(true, { abilityType: "CLASS_POWER", selected: false, supplementId: "supplement" }), false);
	equal(requiresGuidedPowerChoice(true, { abilityType: "PARANORMAL_POWER", selected: false }), false);
	equal(requiresGuidedPowerChoice(false, { abilityType: "CLASS_POWER", selected: false }), false);
});

test("only acquired guided selections are protected from direct removal", () => {
	equal(isGuidedPowerProtected({ selected: true, guidedChoice: true }), true);
	equal(isGuidedPowerProtected({ selected: true }), false);
	equal(isGuidedPowerProtected({ selected: false, guidedChoice: true }), false);
});
