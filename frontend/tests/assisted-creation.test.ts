import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import {
	assessAssistedSkills,
	canChangeAssistedSkills,
	reconcileFixedSkills,
	assistedTrailAvailable,
	assistedAuthorityMismatch,
	manualCreationPowers,
	type SkillCatalog,
} from "@/features/characters/creation/assisted-creation";

const options: SkillCatalog = {
	skills: [
		{ id: "luta", baseAttributeId: "forca" },
		{ id: "pontaria", baseAttributeId: "agilidade" },
		{ id: "fortitude", baseAttributeId: "vigor" },
		{ id: "reflexos", baseAttributeId: "agilidade" },
		{ id: "ocultismo", baseAttributeId: "int" },
		{ id: "vontade", baseAttributeId: "presenca" },
	],
	trainingLevels: [
		{ id: "5", bonus: 5 },
		{ id: "10", bonus: 10 },
	],
};
const budget = {
	total: 3,
	fixedIds: ["ocultismo"],
	groups: [{ label: "Arma", alternatives: [["luta"], ["pontaria"]] }],
	masterChoices: 0,
	notes: [],
};
const skill = (id: string, trainingLevelId: string | null, attributeId = "int") =>
	({ id, trainingLevelId, attributeId, otherBonus: 0 });

test("fixed training selects +5 using its base attribute without discarding manual picks", () => {
	const manual = [skill("pontaria", "5"), skill("luta", "5"), skill("vontade", null)];
	const prepared = reconcileFixedSkills(manual, options, budget);
	deepEqual(prepared, [...manual, skill("ocultismo", "5")]);
	const changed = reconcileFixedSkills(prepared, options, { ...budget, fixedIds: ["reflexos"] });
	deepEqual(changed, [...prepared, skill("reflexos", "5", "agilidade")]);
});

test("assisted quota counts unique trained rows rather than all edited rows", () => {
	const result = assessAssistedSkills(
		[skill("ocultismo", "5"), skill("luta", "5"), skill("vontade", null), skill("luta", "5")],
		options,
		budget,
	);
	equal(result.trainedCount, 2);
	equal(result.remaining, 1);
	equal(result.duplicateIds.length, 1);
	equal(result.valid, false);
});

test("each required alternative group must have a complete trained subset", () => {
	const requirement = { ...budget, groups: [
		{ label: "Arma", alternatives: [["luta"], ["pontaria"]] },
		{ label: "Defesa", alternatives: [["fortitude"], ["reflexos"]] },
	] };
	const valid = assessAssistedSkills([skill("ocultismo","5"), skill("luta","5"), skill("reflexos","5")],options,requirement);
	equal(valid.valid, true);
	const wrong = assessAssistedSkills([skill("ocultismo","5"), skill("luta","5"), skill("pontaria","5")],options,requirement);
	deepEqual(wrong.missingGroups, ["Defesa"]);
	equal(wrong.valid, false);
});

test("higher training must be adjusted even if the number of picks matches", () => {
	const result=assessAssistedSkills([skill("ocultismo","5"),skill("luta","10"),skill("fortitude","5")],options,budget);
	equal(result.trainedCount,3);
	deepEqual(result.invalidTrainingIds,["luta"]);
	equal(result.valid,false);
});

test("a smaller quota preserves existing choices but forbids adding beyond it", () => {
	const prior=[skill("ocultismo","5"),skill("luta","5"),skill("fortitude","5")];
	const smaller={...budget,total:2};
	equal(assessAssistedSkills(prior,options,smaller).remaining,-1);
	equal(canChangeAssistedSkills(prior,[...prior,skill("reflexos","5")],options,smaller),false);
	equal(canChangeAssistedSkills(prior,prior.slice(0,2),options,smaller),true);
	equal(canChangeAssistedSkills(prior,[skill("ocultismo",null),...prior.slice(1)],options,smaller),false);
});

test("assisted trail availability follows progression mode instead of actual NEX alone", () => {
	equal(assistedTrailAvailable(5,null),false);
	equal(assistedTrailAvailable(10,null),true);
	equal(assistedTrailAvailable(99,1),false);
	equal(assistedTrailAvailable(0,2),true);
});

test("automatic powers never become user selection IDs", () => {
	deepEqual(manualCreationPowers(["fixed","manual","unknown"], [{id:"fixed",automatic:true},{id:"manual"}],["fixed"]),["manual"]);
});

test("fresh context mode must match cached campaign authority before wizard continues", () => {
	equal(assistedAuthorityMismatch(null, { initialNex: 5, initialLevel: null, trailAvailable: false }), true);
	equal(assistedAuthorityMismatch({ initialNex: 5, initialLevel: null }, null), true);
	equal(assistedAuthorityMismatch(null, null), false);
	equal(assistedAuthorityMismatch({ initialNex: 5, initialLevel: null }, { initialNex: 5, initialLevel: null, trailAvailable: false }), false);
	equal(assistedAuthorityMismatch({ initialNex: 5, initialLevel: null }, { initialNex: 10, initialLevel: null, trailAvailable: true }), true);
});

test("same-enabled changes to NEX or level are detected even above trail unlock", () => {
	equal(assistedAuthorityMismatch({ initialNex: 10, initialLevel: null }, { initialNex: 15, initialLevel: null, trailAvailable: true }), true);
	equal(assistedAuthorityMismatch({ initialNex: 0, initialLevel: 2 }, { initialNex: 0, initialLevel: 3, trailAvailable: true }), true);
	equal(assistedAuthorityMismatch({ initialNex: 0, initialLevel: 2 }, { initialNex: 0, initialLevel: 2, trailAvailable: true }), false);
});
