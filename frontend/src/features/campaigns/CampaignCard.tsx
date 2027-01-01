import { Link } from "@tanstack/react-router";
import { CampaignStatus } from "@/features/campaigns/CampaignArchiveLayout";
import {
	campaignPanel,
	campaignSecondaryAction,
} from "@/features/campaigns/campaign-visuals";
import type { Campaign } from "@/shared/contracts/campaign";
import { CampaignDeleteAction } from "@/features/campaigns/CampaignDeleteAction";

export function CampaignCard({
	campaign,
	systemName,
}: {
	campaign: Campaign;
	systemName: string;
}) {
	return (
		<article className={campaignPanel}>
			<div className="mb-3 flex flex-wrap items-center gap-2 font-serif text-base text-(--muted)">
				{systemName}
				<CampaignStatus status={campaign.status} />
			</div>
			<h3 className="font-serif text-3xl font-semibold">
				<Link
					to={`/campaigns/${campaign.id}`}
					className="hover:text-(--accent)"
				>
					{campaign.name}
				</Link>
			</h3>
			<p className="my-3 line-clamp-3 min-h-12 font-serif text-lg leading-snug italic text-(--ink)">
				{campaign.description || "Uma história ainda por escrever."}
			</p>
			<div className="flex flex-wrap gap-5">
				<Link
					to={`/campaigns/${campaign.id}`}
					className={campaignSecondaryAction}
				>
					Abrir campanha
				</Link>
				<CampaignDeleteAction campaign={campaign} />
			</div>
		</article>
	);
}
