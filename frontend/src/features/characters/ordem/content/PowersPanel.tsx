import { NotificationAction } from "@/shared/lib/notification-messages";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
	RpgEmptyState,
	RpgErrorState,
	RpgSkeleton,
} from "@/components/feedback/RemoteState";
import { ContentPanelHeader } from "@/features/characters/ordem/content/ContentPanelHeader";
import { PowerCard } from "@/features/characters/ordem/content/PowerCard";
import { PowerPickerModal } from "@/features/characters/ordem/content/PowerPickerModal";
import { powerTypeOptions } from "@/features/characters/ordem/content/power-options";
import { characterApi } from "@/shared/api/domains";
import { keys, queries, useDomainMutation } from "@/shared/api/queries";
import type { OrdemData } from "@/shared/contracts/character-sheet";

import { matchesName } from "@/shared/lib/search";

export function PowersPanel({
	characterId,
	progression,
}: {
	characterId: string;
	progression: OrdemData;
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
	const selected = powers.data.filter((power) => power.selected);
	const visible = selected.filter(
		(power) =>
			matchesName(power.name, query) &&
			(type === "all" || power.abilityType === type),
	);
	const available = powers.data.filter(
		(power) => !power.selected && matchesName(power.name, catalogQuery),
	);
	return (
		<section aria-label="Poderes da ficha">
			<ContentPanelHeader
				count={selected.length}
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
			{mutation.error && !catalogOpen && (
				<p
					role="alert"
					className="mb-4 border-l-2 border-(--danger) pl-3 text-sm"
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
				<div className="grid gap-3 md:grid-cols-2">
					{visible.map((power) => (
						<PowerCard
							key={power.id}
							power={power}
							currentProgression={current}
							pending={mutation.isPending}
							onChoose={() =>
								mutation.mutate({ id: power.id, selected: false })
							}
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
				pending={mutation.isPending}
				error={mutation.error}
				onAdd={(power) =>
					mutation.mutate(
						{ id: power.id, selected: true },
						{ onSuccess: () => setCatalogOpen(false) },
					)
				}
				onClose={() => setCatalogOpen(false)}
			/>
		</section>
	);
}
