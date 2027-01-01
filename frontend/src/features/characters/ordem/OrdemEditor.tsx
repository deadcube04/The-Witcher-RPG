import {
	activeSupplementIds,
	campaignRuleIds,
	combinedSupplement,
} from "@/shared/lib/active-supplements";
import type { SheetEditorProps } from "@/features/characters/registry";
import { OrdemAttributes } from "@/features/characters/ordem/OrdemAttributes";
import { OrdemIdentity } from "@/features/characters/ordem/OrdemIdentity";
import { OrdemResources } from "@/features/characters/ordem/OrdemResources";
import { useQuery } from "@tanstack/react-query";
import { queries } from "@/shared/api/queries";

export function OrdemEditor({
	npc,
	assistedLevelUp,
	value,
	onChange,
	disabled,
	campaign,
	supplementId,
	supplementIds,
	onSupplementsChange,
	onSupplementChange,
	supplementRuleIds,
	onSupplementRulesChange,
}: SheetEditorProps) {
	const supplements = useQuery(queries.supplements);
	if (value.kind !== "ordem-paranormal") return null;
	const active = combinedSupplement(
		supplements.data,
		activeSupplementIds(campaign, supplementId, supplementIds),
	);
	const selectedRuleIDs = campaign
		? campaignRuleIds(campaign)
		: (supplementRuleIds ?? []);
	const determinationEnabled =
		value.progressionMode === "patent" ||
		Boolean(
			active?.rules.some(
				(rule) =>
					rule.slug === "jogando-sem-sanidade" &&
					selectedRuleIDs.includes(rule.id),
			),
		);
	return (
		<div className="space-y-8">
			<OrdemIdentity
				npc={npc}
				assistedLevelUp={assistedLevelUp}
				value={value}
				onChange={onChange}
				disabled={disabled}
				campaign={campaign}
				supplementId={supplementId}
				supplementIds={supplementIds}
				onSupplementsChange={onSupplementsChange}
				onSupplementChange={onSupplementChange}
				supplementRuleIds={supplementRuleIds}
				onSupplementRulesChange={onSupplementRulesChange}
			/>
			<OrdemAttributes
				maximum={npc ? 99 : 5}
				value={value.attributes}
				onChange={(attributes) => onChange({ ...value, attributes })}
				disabled={disabled}
			/>
			<OrdemResources
				creatingNPC={npc}
				value={value.resources}
				determinationEnabled={determinationEnabled}
				onChange={(resources) => onChange({ ...value, resources })}
				disabled={disabled}
			/>
		</div>
	);
}
