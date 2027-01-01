import type { CharacterSkillUpdate } from "@/shared/contracts/character-skill";

export type SkillCatalog = {
	skills: ReadonlyArray<{ id: string; baseAttributeId: string | null }>;
	trainingLevels: ReadonlyArray<{ id: string; bonus: number }>;
};
export type AssistedSkillBudget = {
	total: number;
	fixedIds: string[];
	groups: Array<{ label: string; alternatives: string[][] }>;
	masterChoices: number;
	notes: string[];
};

export function assistedTrailAvailable(nex: number, level: number | null): boolean {
	return level === null ? nex >= 10 : level >= 2;
}

type AssistedStart = {
	initialNex: number;
	initialLevel: number | null;
};

export function assistedAuthorityMismatch(
	cached: AssistedStart | null,
	supplied: (AssistedStart & { trailAvailable: boolean }) | null,
): boolean {
	if (!cached || !supplied) return cached !== supplied;
	return cached.initialNex !== supplied.initialNex ||
		cached.initialLevel !== supplied.initialLevel ||
		assistedTrailAvailable(cached.initialNex, cached.initialLevel) !== supplied.trailAvailable;
}

function trainingBonus(
	skill: CharacterSkillUpdate,
	catalog: SkillCatalog,
): number | undefined {
	return skill.trainingLevelId === null
		? 0
		: catalog.trainingLevels.find((level) => level.id === skill.trainingLevelId)?.bonus;
}

export function assessAssistedSkills(
	skills: ReadonlyArray<CharacterSkillUpdate>,
	catalog: SkillCatalog,
	budget: AssistedSkillBudget,
) {
	const ids = new Set<string>();
	const duplicateIds = new Set<string>();
	const trained = new Set<string>();
	const validTrained = new Set<string>();
	const invalidTrainingIds = new Set<string>();
	for (const skill of skills) {
		if (ids.has(skill.id)) duplicateIds.add(skill.id);
		ids.add(skill.id);
		const bonus = trainingBonus(skill, catalog);
		if (bonus !== undefined && bonus > 0) trained.add(skill.id);
		if (bonus === 5) validTrained.add(skill.id);
		if (bonus !== 0 && bonus !== 5) invalidTrainingIds.add(skill.id);
	}
	const missingFixed = budget.fixedIds.filter((id) => !validTrained.has(id));
	const missingGroups = budget.groups.filter((group) =>
		!group.alternatives.some((alternative) =>
			alternative.every((id) => validTrained.has(id)),
		),
	).map((group) => group.label);
	const remaining = budget.total - trained.size;
	return {
		trainedCount: trained.size,
		remaining,
		missingFixed,
		missingGroups,
		invalidTrainingIds: [...invalidTrainingIds],
		duplicateIds: [...duplicateIds],
		valid: remaining === 0 && !missingFixed.length && !missingGroups.length &&
			!invalidTrainingIds.size && !duplicateIds.size,
	};
}

export function reconcileFixedSkills(
	skills: CharacterSkillUpdate[],
	catalog: SkillCatalog,
	budget: AssistedSkillBudget,
): CharacterSkillUpdate[] {
	const trained = catalog.trainingLevels.find((level) => level.bonus === 5);
	if (!trained) return skills;
	let next = skills;
	for (const id of new Set(budget.fixedIds)) {
		const existing = next.find((skill) => skill.id === id);
		if (existing) {
			if (existing.trainingLevelId !== trained.id)
				next = next.map((skill) => skill === existing
					? { ...skill, trainingLevelId: trained.id }
					: skill,
				);
			continue;
		}
		const definition = catalog.skills.find((skill) => skill.id === id);
		if (definition?.baseAttributeId) {
			next = [...next, {
				id,
				attributeId: definition.baseAttributeId,
				trainingLevelId: trained.id,
				otherBonus: 0,
			}];
		}
	}
	return next;
}

export function canChangeAssistedSkills(
	prior: CharacterSkillUpdate[],
	next: CharacterSkillUpdate[],
	catalog: SkillCatalog,
	budget: AssistedSkillBudget,
): boolean {
	const before = assessAssistedSkills(prior, catalog, budget);
	const after = assessAssistedSkills(next, catalog, budget);
	return !after.missingFixed.length &&
		after.trainedCount <= Math.max(before.trainedCount, budget.total) &&
		after.invalidTrainingIds.every((id) => before.invalidTrainingIds.includes(id));
}

export function manualCreationPowers(
	selected: string[],
	powers: ReadonlyArray<{ id: string; automatic?: boolean }>,
	automaticIds: string[],
): string[] {
	const automatic = new Set(automaticIds);
	const available = new Set(powers.filter((power) => !power.automatic).map((power) => power.id));
	return [...new Set(selected.filter((id) => available.has(id) && !automatic.has(id)))];
}
