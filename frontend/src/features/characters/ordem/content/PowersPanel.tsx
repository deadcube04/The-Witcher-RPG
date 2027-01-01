import { NotificationAction } from "@/shared/lib/notification-messages";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
	RpgEmptyState,
	RpgErrorState,
	RpgSkeleton,
} from "@/components/feedback/RemoteState";
import { ContentPanelHeader } from "@/features/characters/ordem/content/ContentPanelHeader";
import { RepeatablePowerChoices } from "@/features/characters/ordem/content/RepeatablePowerChoices";
import { PowerCard } from "@/features/characters/ordem/content/PowerCard";
import { PowerPickerModal } from "@/features/characters/ordem/content/PowerPickerModal";
import { powerTypeOptions } from "@/features/characters/ordem/content/power-options";
import { requiresGuidedPowerChoice, isGuidedPowerProtected } from "@/features/characters/ordem/content/guided-power-choice";
import { characterApi } from "@/shared/api/domains";
import { keys, queries, useDomainMutation } from "@/shared/api/queries";
import type { OrdemData } from "@/shared/contracts/character-sheet";

import { matchesName } from "@/shared/lib/search";

export function PowersPanel({
	characterId,
	progression,
	guidedBasePowers = false,
}: {
	characterId: string;
	progression: OrdemData;
	guidedBasePowers?: boolean;
}) {
	const [query, setQuery] = useState("");
	const [type, setType] = useState("all");
	const [catalogQuery, setCatalogQuery] = useState("");
	const [catalogOpen, setCatalogOpen] = useState(false);
	const powers = useQuery(queries.powers(characterId));
	const mutation = useDomainMutation(
		(value: { id: string; selected: boolean }) =>
			characterApi.setPower(characterId, value.id, value.selected),
		[keys.powers(characterId), keys.defense(characterId)],
		NotificationAction.PowerAdd,
	);
	if (powers.isPending) return <RpgSkeleton />;
	if (powers.error)
		return (
			<RpgErrorState error={powers.error} retry={() => void powers.refetch()} />
		);
	const current =
		progression.progressionMode === "level-nex"
			? (progression.level ?? 1) * 5
			: progression.nex;
	const choices = powers.data.filter((power) => power.choiceKind);
	const selected = powers.data.filter(
		(power) => power.selected && !power.choiceKind,
	);
	const visible = selected.filter(
		(power) =>
			matchesName(power.name, query) &&
			(type === "all" || power.abilityType === type),
	);
	const available = powers.data.filter(
		(power) =>
			!power.choiceKind &&
			!power.selected &&
			matchesName(power.name, catalogQuery),
	);
	return (
		<section
			aria-label="Poderes da ficha"
			className="flex min-h-0 min-w-0 flex-col [@media(min-width:1024px)_and_(min-height:700px)]:flex-1 [@media(min-width:1024px)_and_(min-height:700px)]:overflow-hidden"
		>
			<div className="shrink-0 border-b border-(--edge) pb-2">
				<ContentPanelHeader
					title="Poderes do agente"
					readiness
					count={selected.length + choices.filter((p) => p.selected).length}
					query={query}
					onQueryChange={setQuery}
					filter={type}
					onFilterChange={setType}
					filterLabel="Tipo"
					filterOptions={powerTypeOptions}
					onAdd={() => {
						setCatalogQuery("");
						setCatalogOpen(true);
					}}
				/>
			</div>
			{choices.length > 0 && (
				<RepeatablePowerChoices characterId={characterId} powers={choices} />
			)}
			{mutation.error && !catalogOpen && (
				<p
					role="alert"
					className="my-2 shrink-0 border border-(--danger) p-2 text-sm"
				>
					{mutation.error.message}
				</p>
			)}
			{visible.length === 0 ? (
				<RpgEmptyState
					title={
						selected.length === 0
							? "Nenhum poder escolhido"
							: "Nenhum poder encontrado"
					}
				>
					<p>
						{selected.length === 0
							? "Adicione um poder do catálogo à ficha."
							: "Tente outra busca ou altere o filtro."}
					</p>
				</RpgEmptyState>
			) : (
				<div className="grid min-h-0 min-w-0 content-start gap-3 py-3 @min-[44rem]:grid-cols-2 [@media(min-width:1024px)_and_(min-height:700px)]:flex-1 [@media(min-width:1024px)_and_(min-height:700px)]:overflow-y-auto [@media(min-width:1024px)_and_(min-height:700px)]:pr-2 [scrollbar-width:thin] [scrollbar-color:var(--edge)_var(--canvas)]">
					{visible.map((power) => (
						<PowerCard
							key={power.id}
							power={power}
							currentProgression={power.nexBased ? progression.nex : current}
							pending={mutation.isPending}
							onChoose={() => {
								if (isGuidedPowerProtected(power)) return;
								mutation.mutate({ id: power.id, selected: false });
							}}
						/>
					))}
				</div>
			)}
			<PowerPickerModal
				open={catalogOpen}
				query={catalogQuery}
				onQueryChange={setCatalogQuery}
				powers={available}
				currentProgression={current}
				currentNEX={progression.nex}
				guidedBasePowers={guidedBasePowers}
				pending={mutation.isPending}
				error={mutation.error}
				onAdd={(power) => {
					if (requiresGuidedPowerChoice(guidedBasePowers, power)) return;
					mutation.mutate(
						{ id: power.id, selected: true },
						{ onSuccess: () => setCatalogOpen(false) },
					);
				}}
				onClose={() => setCatalogOpen(false)}
			/>
		</section>
	);
}
