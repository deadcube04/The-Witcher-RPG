import {
	activeSupplementIds,
	campaignRuleIds,
} from "@/shared/lib/active-supplements";
import type { Campaign } from "@/shared/contracts/campaign";
import type { OrdemData } from "@/shared/contracts/character-sheet";
import type { Supplement } from "@/shared/contracts/supplement";
import { expandSupplementRuleIds } from "@/shared/lib/supplement-rules";

export function campaignProgression(
	campaign?: Campaign,
	supplement?: Supplement,
): "nex" | "level-nex" | "patent" | undefined {
	if (!campaign || (activeSupplementIds(campaign).length > 0 && !supplement))
		return undefined;
	const ids = expandSupplementRuleIds(
		supplement?.rules ?? [],
		campaignRuleIds(campaign),
	);
	const enabled = (slug: string) =>
		supplement?.rules.some(
			(rule) => rule.slug === slug && ids.includes(rule.id),
		);
	if (enabled("evolucao-por-patentes")) return "patent";
	if (enabled("nex-experiencia-p100-separando-nivel-e-nex")) return "level-nex";
	return "nex";
}

export function applyCampaignProgression(
	data: OrdemData,
	required: ReturnType<typeof campaignProgression>,
): OrdemData {
	if (
		!required ||
		data.progressionMode === "survivor" ||
		data.progressionMode === required
	)
		return data;
	return {
		...data,
		progressionMode: required,
		level: required === "level-nex" ? 1 : null,
		patent: required === "patent" ? "recruta" : null,
		survivorClassId: null,
		survivorStage: null,
		survivorTrailId: null,
	};
}
