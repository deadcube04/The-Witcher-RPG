import { CampaignInviteCode } from "@/features/campaigns/CampaignInviteCode";
import { CampaignNPCs } from "@/features/campaigns/CampaignNPCs";
import { SheetList, CampaignRoster } from "@/features/access/PlayerSheets";
import { can, roster } from "@/shared/api/access";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import { useEffect } from "react";
import { RpgErrorState, RpgSkeleton } from "@/components/feedback/RemoteState";
import { queries } from "@/shared/api/queries";
import { rememberAccess } from "@/shared/lib/recent-access";
import { CampaignDeleteAction } from "@/features/campaigns/CampaignDeleteAction";
import { ArchiveEyebrow, MediaFrame } from "@/components/layout/ArchiveSurface";
import { systemArt } from "@/shared/lib/system-art";
import { CampaignRulesEditor } from "@/features/campaigns/CampaignRulesEditor";

export function CampaignDetailPage() {
	const { campaignId = "" } = useParams({ strict: false });
	const campaign = useQuery(queries.campaign(campaignId));

	const systems = useQuery(queries.systems);
	const sheets = useQuery({ ...roster(campaignId), enabled: can("master") });
	useEffect(() => {
		if (campaign.data)
			rememberAccess({
				kind: "campaigns",
				id: campaign.data.id,
				name: campaign.data.name,
			});
	}, [campaign.data]);
	if (campaign.isPending || systems.isPending) return <RpgSkeleton />;
	if (campaign.isError)
		return (
			<RpgErrorState
				error={campaign.error}
				retry={() => void campaign.refetch()}
			/>
		);
	if (systems.isError)
		return (
			<RpgErrorState
				error={systems.error}
				retry={() => void systems.refetch()}
			/>
		);
	const item = campaign.data;
	const system = systems.data.find((entry) => entry.id === item.systemId);
	return (
		<div className="space-y-5">
			<Link
				to="/campaigns"
				className="inline-flex min-h-11 items-center text-sm text-(--muted) underline decoration-(--edge) underline-offset-4 hover:text-(--accent)"
			>
				← Todas as campanhas
			</Link>
			<MediaFrame
				src={item.coverImageUrl || systemArt(system?.slug)}
				alt="Ilustração da campanha"
				priority
				className="min-h-64"
			>
				<div className="flex min-h-64 flex-col justify-between gap-5 p-6 md:p-8">
					<ArchiveEyebrow>
						{system?.name ?? "Sistema indisponível"} /{" "}
						{item.status === "active" ? "Em andamento" : "Arquivada"}
					</ArchiveEyebrow>
					<div className="max-w-4xl">
						<h1 className="font-serif text-4xl leading-[0.94] tracking-[-0.045em] text-white md:text-5xl">
							{item.name}
						</h1>
						<div className="mt-7 flex flex-wrap gap-3">
							{can("combat") && system?.slug === "ordem-paranormal" && (
								<Link
									to="/campaigns/$campaignId/master"
									params={{ campaignId: item.id }}
									className="inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-(--accent) px-5 font-bold text-(--on-accent) hover:brightness-110 focus-visible:outline-2"
								>
									Abrir painel do mestre
								</Link>
							)}
							<CampaignDeleteAction campaign={item} />
						</div>
					</div>
				</div>
			</MediaFrame>
			<CampaignInviteCode key={item.id} code={item.inviteCode} />
			{can("master") && system?.slug === "ordem-paranormal" && (
				<section className="space-y-4 border-y border-(--edge) py-5">
					<div className="flex flex-wrap items-center justify-between gap-4">
						<h2 className="font-serif text-3xl">NPCs da campanha</h2>
						{item.status === "active" && (
							<CampaignNPCs key={item.id} campaign={item} system={system} />
						)}
					</div>
					{sheets.isPending ? (
						<RpgSkeleton />
					) : sheets.isError ? (
						<RpgErrorState
							error={sheets.error}
							retry={() => void sheets.refetch()}
						/>
					) : sheets.data.some((s) => s.npc) ? (
						<SheetList
							items={sheets.data.filter((s) => s.npc)}
							campaign={item.id}
						/>
					) : (
						<p className="text-sm text-(--muted)">
							Nenhum NPC com ficha nesta campanha. Os NPCs rápidos ficam apenas
							na cena.
						</p>
					)}
				</section>
			)}
			<CampaignRulesEditor campaign={item} />
			<div className="grid gap-6 @min-[44rem]:grid-cols-[minmax(0,0.75fr)_minmax(20rem,1.25fr)]">
				<div>
					<ArchiveEyebrow>Sinopse do registro</ArchiveEyebrow>
					<p className="mt-5 max-w-3xl whitespace-pre-wrap font-serif text-xl leading-7 text-(--muted)">
						{item.description || "Esta campanha ainda não tem uma descrição."}
					</p>
				</div>
				{can("master") && (
					<CampaignRoster id={item.id} systemId={item.systemId} />
				)}
			</div>
		</div>
	);
}
