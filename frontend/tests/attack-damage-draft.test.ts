import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { attackDamageDraft } from "@/features/combat/draft";

test("ordinary attacks keep their single primary damage part and bonus", () => {
	const draft = attackDamageDraft({ damageExpression: "2d6+3", damageType: "impacto" });
	deepEqual(draft.parts, [{ type: "impacto", formula: "2d6+3", dice: null, total: 0, bonus: 3 }]);
	equal(draft.summary, "2d6+3 impacto");
});

test("mixed attacks preload each damage type separately in the composer", () => {
	const draft = attackDamageDraft({
		damageExpression: "1d8",
		damageType: "perfuracao",
		additionalDamage: [
			{ expression: "1d12", damageType: "sangue" },
			{ expression: "2d4+1", damageType: "energia" },
		],
	});
	deepEqual(draft.parts.map(({ type, formula, bonus, total, dice }) => ({ type, formula, bonus, total, dice })), [
		{ type: "perfuracao", formula: "1d8", bonus: 0, total: 0, dice: null },
		{ type: "sangue", formula: "1d12", bonus: 0, total: 0, dice: null },
		{ type: "energia", formula: "2d4+1", bonus: 1, total: 0, dice: null },
	]);
	equal(draft.summary, "1d8 perfuracao + 1d12 sangue + 2d4+1 energia");
});

test("conditional or non-dice references remain editable manual parts", () => {
	const draft = attackDamageDraft({
		damageExpression: "1d8",
		damageType: "corte",
		additionalDamage: [{ expression: "se a condição ocorrer", damageType: "sangue" }],
	});
	deepEqual(draft.parts[1], { type: "sangue", formula: "se a condição ocorrer", dice: null, total: 0, bonus: 0 });
});
