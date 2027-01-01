import type {
	AssistedLevelUp,
	SupplementSettings,
} from "@/shared/contracts/campaign";
import type { Supplement } from "@/shared/contracts/supplement";
import { expandSupplementRuleIds } from "@/shared/lib/supplement-rules";

export function assistedMode(
	selected: SupplementSettings[],
	catalog: Supplement[],
): "nex" | "level-nex" | "patent" {
	const active = new Set<string>();
	for (const entry of selected) {
		const rules = catalog.find((s) => s.id === entry.id)?.rules ?? [];
		const ids = expandSupplementRuleIds(rules, entry.ruleIds);
		for (const rule of rules) if (ids.includes(rule.id)) active.add(rule.slug);
	}
	if (active.has("evolucao-por-patentes")) return "patent";
	if (active.has("nex-experiencia-p100-separando-nivel-e-nex"))
		return "level-nex";
	return "nex";
}
export function normalizeAssistedSettings(
	value: AssistedLevelUp | null | undefined,
	mode: ReturnType<typeof assistedMode>,
): AssistedLevelUp | null {
	if (!value || mode === "patent") return null;
	return {
		initialNex:
			mode === "nex" && value.initialNex !== 99
				? Math.max(5, Math.min(95, Math.floor(value.initialNex / 5) * 5))
				: value.initialNex,
		initialLevel: mode === "level-nex" ? (value.initialLevel ?? 1) : null,
	};
}
