import type { SelectOption } from "@/components/primitives/RpgControls";

export const powerTypeLabels: Record<string, string> = {
	CLASS_POWER: "Poder de classe",
	TRAIL_ABILITY: "Habilidade de trilha",
	GENERAL_POWER: "Poder geral",
	PARANORMAL_POWER: "Poder paranormal",
};

export const powerTypeOptions: SelectOption[] = [
	{ value: "all", label: "Todos" },
	...Object.entries(powerTypeLabels).map(([value, label]) => ({
		value,
		label,
	})),
];
