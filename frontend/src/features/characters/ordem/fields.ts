export const attributeFields = [
	{ key: "agility", label: "Agilidade", abbreviation: "AGI" },
	{ key: "strength", label: "Força", abbreviation: "FOR" },
	{ key: "intellect", label: "Intelecto", abbreviation: "INT" },
	{ key: "presence", label: "Presença", abbreviation: "PRE" },
	{ key: "vigor", label: "Vigor", abbreviation: "VIG" },
] as const;
export const resourceFields = [
	{ key: "health", label: "Vida" },
	{ key: "effort", label: "Esforço" },
	{ key: "sanity", label: "Sanidade" },
] as const;
export const sheetResources = [
	{ key: "health", label: "Vida", abbreviation: "PV", tone: "health" },
	{ key: "sanity", label: "Sanidade", abbreviation: "SAN", tone: "sanity" },
	{ key: "effort", label: "Esforço", abbreviation: "PE", tone: "effort" },
	{
		key: "determination",
		label: "Determinação",
		abbreviation: "PD",
		tone: "determination",
	},
] as const;

import type { OrdemData } from "@/shared/contracts/character-sheet";
import type { CharacterOptions } from "@/shared/contracts/character-options";
export function agentStats(value: OrdemData, options?: CharacterOptions) {
	return [
		[
			value.progressionMode === "survivor" ? "Estágio" : "NEX",
			value.progressionMode === "survivor"
				? String(value.survivorStage ?? 1)
				: `${value.nex}%`,
		],
		[
			"Classe",
			value.progressionMode === "survivor"
				? "Sobrevivente"
				: (options?.classes.find((entry) => entry.id === value.classId)?.name ??
					"Não definida"),
		],
		[
			"Origem",
			options?.origins.find((entry) => entry.id === value.originId)?.name ??
				"Não definida",
		],
	] as const;
}
