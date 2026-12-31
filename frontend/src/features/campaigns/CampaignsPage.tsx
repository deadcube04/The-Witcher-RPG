import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { RpgErrorState, RpgSkeleton } from "@/components/feedback/RemoteState";
import { PiPlusThin } from "react-icons/pi";
import { CampaignMasthead } from "@/features/campaigns/CampaignArchiveLayout";
import { campaignPrimaryAction } from "@/features/campaigns/campaign-visuals";
import { queries } from "@/shared/api/queries";
import { useListFilters } from "@/shared/hooks/useListFilters";
import { matchesName } from "@/shared/lib/search";
import { CampaignFilters } from "@/features/campaigns/CampaignFilters";
import { CampaignList } from "@/features/campaigns/CampaignList";

export function CampaignsPage() {
	const campaigns = useQuery(queries.campaigns);
	const systems = useQuery(queries.systems);
	const { filters, update } = useListFilters();
	if (campaigns.isPending || systems.isPending) return <RpgSkeleton />;
	if (campaigns.isError)
		return (
			<RpgErrorState
				error={campaigns.error}
				retry={() => void campaigns.refetch()}
			/>
		);
	if (systems.isError)
		return (
			<RpgErrorState
				error={systems.error}
				retry={() => void systems.refetch()}
			/>
		);
	const filtered = campaigns.data.filter(
		(campaign) =>
			matchesName(campaign.name, filters.q) &&
			(!filters.systemId || campaign.systemId === filters.systemId),
	);
	return (
		<div className="mx-auto max-w-[1640px] space-y-4">
			<CampaignMasthead
				title="Suas campanhas"
				description="Organize suas campanhas e reúna os personagens de cada história."
			/>
			<div className="flex flex-wrap items-end gap-4 border-b border-(--edge) pb-4">
				<div className="min-w-0 flex-1 basis-80">
					<CampaignFilters
						filters={filters}
						systems={systems.data}
						onChange={update}
					/>
				</div>
				<Link to="/campaigns/new" className={campaignPrimaryAction}>
					<PiPlusThin className="size-6" aria-hidden="true" />
					Nova campanha
				</Link>
			</div>
			<CampaignList campaigns={filtered} systems={systems.data} />
		</div>
	);
}
