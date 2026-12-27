import type { CharacterSkill } from "@/shared/contracts/character-skill";
import type { OrdemData } from "@/shared/contracts/character-sheet";

export function rollParameters(
	skill: CharacterSkill,
	attributes?: OrdemData["attributes"],
) {
	if (!attributes)
		return { diceCount: skill.diceCount, keep: skill.keep, bonus: skill.bonus };
	let value: number;
	switch (skill.attributeSlug) {
		case "agilidade":
			value = attributes.agility;
			break;
		case "forca":
			value = attributes.strength;
			break;
		case "intelecto":
			value = attributes.intellect;
			break;
		case "presenca":
			value = attributes.presence;
			break;
		case "vigor":
			value = attributes.vigor;
			break;
		default:
			return {
				diceCount: skill.diceCount,
				keep: skill.keep,
				bonus: skill.bonus,
			};
	}
	return {
		diceCount: value === 0 ? 2 : value,
		keep: value === 0 ? ("lowest" as const) : ("highest" as const),
		bonus: skill.bonus,
	};
}

function modifier(value: number): string {
	return value === 0 ? "" : value > 0 ? ` + ${value}` : ` − ${Math.abs(value)}`;
}

export function formatSkillTest(
	test: ReturnType<typeof rollParameters>,
	training = test.bonus,
): string {
	const dice = `${test.diceCount}D20${test.keep === "lowest" ? " (menor)" : ""}`;
	return dice + modifier(training) + modifier(test.bonus - training);
}
