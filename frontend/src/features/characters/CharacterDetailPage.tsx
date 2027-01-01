import { sheetRef } from "@/shared/api/sheet-path";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import { useEffect } from "react";
import { RpgErrorState, RpgSkeleton } from "@/components/feedback/RemoteState";
import { queries } from "@/shared/api/queries";
import { rememberAccess } from "@/shared/lib/recent-access";
import { EditableCharacterSheet } from "@/features/characters/EditableCharacterSheet";

export function CharacterDetailPage() {
	const { characterId = "", campaignId } = useParams({ strict: false });
	const ref = campaignId ? sheetRef(characterId, campaignId) : characterId;
	const character = useQuery({
		...queries.character(ref),
		refetchOnMount: "always",
		refetchInterval: 5000,
	});
	const campaigns = useQuery(queries.campaigns);
	useEffect(() => {
		if (character.data && !campaignId)
			rememberAccess({
				kind: "characters",
				id: character.data.id,
				name: character.data.name,
			});
	}, [character.data, campaignId]);
	if (character.isPending || campaigns.isPending) return <RpgSkeleton />;
	if (character.isError && (!character.data || campaignId))
		return (
			<RpgErrorState
				error={character.error}
				retry={() => void character.refetch()}
			/>
		);
	if (campaigns.isError && !campaigns.data)
		return (
			<RpgErrorState
				error={campaigns.error}
				retry={() => void campaigns.refetch()}
			/>
		);
	const item = character.data;
	const campaign = campaigns.data.find((entry) => entry.id === item.campaignId);
	const campaignReference = campaign ? (
		<Link
			to={`/campaigns/${campaign.id}`}
			className="text-(--accent) underline"
		>
			{campaign.name}
		</Link>
	) : null;
	return (
		<EditableCharacterSheet
			key={ref}
			sheetKey={ref}
			character={item}
			campaignReference={campaignReference}
		/>
	);
}
