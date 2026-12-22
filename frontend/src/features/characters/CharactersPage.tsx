import { can } from "@/shared/api/access";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { RpgErrorState, RpgSkeleton } from "@/components/feedback/RemoteState";
import { PageHeader } from "@/components/navigation/PageHeader";
import { queries } from "@/shared/api/queries";
import { useListFilters } from "@/shared/hooks/useListFilters";
import { matchesName } from "@/shared/lib/search";
import { CharacterFilters } from "@/features/characters/CharacterFilters";
import { CharacterList } from "@/features/characters/CharacterList";

export function CharactersPage() {
	const characters = useQuery(queries.characters);
	const systems = useQuery(queries.systems);
	const campaigns = useQuery(queries.campaigns);
	const { filters, update } = useListFilters();
	if (characters.isPending || systems.isPending || campaigns.isPending)
		return <RpgSkeleton />;
	const error = characters.error ?? systems.error ?? campaigns.error;
	if (error)
		return (
			<RpgErrorState
				error={error}
				retry={() => {
					void characters.refetch();
					void systems.refetch();
					void campaigns.refetch();
				}}
			/>
		);
	const filtered = (characters.data ?? []).filter(
		(sheet) =>
			matchesName(sheet.name, filters.q) &&
			(!filters.systemId || sheet.systemId === filters.systemId) &&
			(!filters.campaignId ||
				(filters.campaignId === "standalone"
					? sheet.campaignId === null
					: filters.campaignId === "linked"
						? sheet.campaignId !== null
						: sheet.campaignId === filters.campaignId)),
	);
	return (
		<>
			<PageHeader
				eyebrow="03 / fichas"
				title="Personagens"
				description="Busque por nome ou filtre por sistema e campanha."
				actions={
					can("sheets") && (
						<Link
							to="/characters/new"
							className="inline-flex min-h-11 items-center rounded-lg bg-(--accent) px-6 text-sm font-bold text-(--on-accent) hover:brightness-110"
						>
							Nova ficha
						</Link>
					)
				}
			/>
			<CharacterFilters
				filters={filters}
				systems={systems.data ?? []}
				campaigns={campaigns.data ?? []}
				onChange={update}
			/>
			<CharacterList characters={filtered} systems={systems.data ?? []} />
		</>
	);
}
