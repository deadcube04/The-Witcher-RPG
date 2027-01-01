import type {
	Action,
	Adjustment,
	Scene,
	Unit,
} from "@/shared/contracts/combat";
import type { OrdemAttackDefinition } from "@/shared/contracts/ordem-attack";
export type Part = Action["parts"][number];
export type Target = Action["targets"][number];
export type Defense = Target["defenses"][number];
export type Draft = (
	| { action: Action; note?: string }
	| { adjustment: Adjustment }
) & { eventId?: string };
export type Open = (draft: Draft) => void;
export const lifeLabel = {
	alive: "Em pé",
	dying: "Morrendo",
	down: "Caído",
	dead: "Morto",
};
export function sameDefense(a: Defense, b: Defense) {
	return (
		a.reduction === b.reduction &&
		a.vulnerable === b.vulnerable &&
		a.resistant === b.resistant &&
		a.immune === b.immune
	);
}
export const emptyDefense = (): Defense => ({
	immune: false,
	resistant: false,
	vulnerable: false,
	reduction: 0,
});
export function damagePart(formula = "", type = "Dano"): Part {
	const text = formula.trim();
	const suffix = " " + type.trim().toLowerCase();
	const expression = text.toLowerCase().endsWith(suffix)
		? text.slice(0, -suffix.length).trim()
		: text;
	const match = /^\d+d\d+\s*([+-]\s*\d+)?$/i.exec(expression);
	return {
		type: type || "Dano",
		formula: match ? expression : text,
		dice: null,
		total: 0,
		bonus: match?.[1] ? Number(match[1].replace(/\s/g, "")) : 0,
	};
}
export function attackDamageDraft(
	definition: Pick<OrdemAttackDefinition, "damageExpression" | "damageType" | "additionalDamage">,
): { parts: Part[]; summary: string } {
	const components = [
		{ expression: definition.damageExpression, damageType: definition.damageType },
		...(definition.additionalDamage ?? []),
	];
	return {
		parts: components.map((component) => damagePart(component.expression, component.damageType)),
		summary: components
			.map((component) => [component.expression || "Não informado", component.damageType].filter(Boolean).join(" "))
			.join(" + "),
	};
}
export function makeAction(
	p: Unit,
	type: Action["type"],
	patch: Partial<Action> = {},
): Action {
	return {
		authorId: p.id,
		type,
		name:
			type === "attack"
				? "Ataque manual"
				: type === "ritual"
					? "Ritual"
					: "Habilidade",
		version: type === "ritual" ? "normal" : "",
		referenceId: "",
		reaction: false,
		outcome: type === "attack" ? "hit" : "none",
		attribute: "Força",
		skill: "Luta",
		diceCount: 1,
		rolls: [],
		natural: 0,
		bonus: 0,
		threshold: 20,
		multiplier: 2,
		parts: type === "attack" ? [damagePart()] : [],
		targets: [],
		...patch,
	};
}
export const unitOptions = (scene: Scene, historical = false) =>
	scene.participants
		.filter((p) => historical || !p.withdrawn)
		.map((p) => ({ value: p.id, label: `${p.position} · ${p.name}` }));
export function makeAdjustment(
	p: Unit,
	resource: Adjustment["resource"] = "PV",
	operation: Adjustment["operation"] = "set",
): Draft {
	return {
		adjustment: {
			id: p.id,
			resource,
			operation,
			value: operation === "set" ? (p.resources[resource]?.current ?? 0) : 0,
		},
	};
}

export type DicePart = Part & { input: string };
export const toDraft = (v: Part): DicePart => ({
	...v,
	input: v.dice?.join(", ") ?? "",
});
export function numbers(s: string): number[] {
	return /^\s*\d{1,8}(?:[\s,]+\d{1,8})*\s*$/.test(s)
		? s
				.trim()
				.split(/[\s,]+/)
				.map(Number)
		: [];
}
