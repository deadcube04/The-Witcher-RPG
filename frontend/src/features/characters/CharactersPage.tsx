import { ArchiveImage } from "@/components/media/ArchiveImage";
import { can } from "@/shared/api/access";
import { useQuery } from "@tanstack/react-query";
import { NewCharacterAction } from "@/features/characters/NewCharacterAction";
import { RpgErrorState, RpgSkeleton } from "@/components/feedback/RemoteState";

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
		<div className="@container/characters mx-auto max-w-[1640px] min-w-0">
			<header className="relative isolate mb-4 flex flex-wrap items-center justify-between gap-4 overflow-hidden border-b-2 border-(--edge) py-4 sm:py-5">
				<ArchiveImage
					src="/textures/nexus-archive-header.webp"
					alt=""
					aria-hidden="true"
					className="absolute inset-y-0 right-0 -z-20 h-full w-3/5 object-cover object-[right_35%] opacity-95"
				/>
				<span
					aria-hidden="true"
					className="absolute inset-0 -z-10 bg-linear-to-r from-(--canvas) from-30% via-(--canvas)/75 via-50% to-transparent"
				/>
				<div className="min-w-0 flex-1 basis-64">
					<h1 className="font-serif text-4xl font-semibold leading-none tracking-tight md:text-[3.75rem]">
						Personagens
					</h1>
					<p className="mt-2 font-serif text-xl leading-tight italic text-(--ink)">
						Busque por nome ou filtre por sistema e campanha.
					</p>
				</div>
				{(can("sheets") || can("linked")) && <NewCharacterAction />}
			</header>
			<CharacterList
				characters={filtered}
				systems={systems.data ?? []}
				campaigns={campaigns.data ?? []}
				filters={
					<CharacterFilters
						filters={filters}
						systems={systems.data ?? []}
						campaigns={campaigns.data ?? []}
						onChange={update}
					/>
				}
			/>
		</div>
	);
}
