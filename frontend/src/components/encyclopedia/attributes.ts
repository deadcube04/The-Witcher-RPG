import { encyclopediaValueLabel } from "@/components/encyclopedia/value-labels";
import type { EncyclopediaSummary } from "@/shared/contracts/encyclopedia";
export function encyclopediaAttributes(
	entry: EncyclopediaSummary,
): [string, string][] {
	const a = entry.attributes;
	const values: [string, string | number | boolean | null | undefined][] = [];
	switch (a.category) {
		case "weapons":
			values.push(
				["Categoria", a.inventoryCategory],
				["Dano", a.damage],
				["Crítico", a.critical],
				["Alcance", a.range],
			);
			break;
		case "rituals":
			values.push(
				["Elemento", a.element],
				["Círculo", a.circle],
				["Execução", a.execution],
				["Alcance", a.range],
			);
			break;
		case "trails":
			values.push(["Classe", a.className]);
			break;
		case "classes":
			values.push(
				["PV iniciais", a.initialPv],
				["PE iniciais", a.initialPe],
				["SAN inicial", a.initialSan],
			);
			break;
		case "modifications":
			values.push(
				["Aplicabilidade", a.appliesTo?.map(encyclopediaValueLabel).join(", ")],
				["Aumento de categoria", a.categoryIncrease],
			);
			break;
		case "powers":
			values.push(["Tipo", a.abilityType], ["Elemento", a.element]);
			break;
		case "equipment":
		case "cursed-items":
			values.push(
				["Tipo", a.itemType],
				["Categoria", a.inventoryCategory],
				["Espaços", a.spaces],
			);
			break;
		case "rules":
			values.push(["Família", a.family], ["Regra opcional", a.optional]);
			break;
	}
	return values
		.filter(
			(pair): pair is [string, string | number | boolean] =>
				pair[1] !== null && pair[1] !== undefined && pair[1] !== "",
		)
		.map(([label, value]) => [
			label,
			typeof value === "boolean"
				? value
					? "Sim"
					: "Não"
				: encyclopediaValueLabel(String(value)),
		]);
}
