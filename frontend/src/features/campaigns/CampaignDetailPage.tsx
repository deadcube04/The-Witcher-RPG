import { CampaignLevelUpPanel } from "@/features/campaigns/CampaignLevelUpPanel";
import { CampaignOperations } from "@/features/campaigns/CampaignOperations";
import { NexusEncyclopediaIcon } from "@/components/primitives/NexusFieldIcon";
import { CampaignInviteCode } from "@/features/campaigns/CampaignInviteCode";
import { CampaignNPCs } from "@/features/campaigns/CampaignNPCs";
import { CampaignRosterList } from "@/features/campaigns/CampaignRosterList";
import { PiCaretRightThin, PiPlusThin } from "react-icons/pi";
import { can, roster } from "@/shared/api/access";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import { useEffect } from "react";
import { RpgErrorState, RpgSkeleton } from "@/components/feedback/RemoteState";
import { queries } from "@/shared/api/queries";
import { rememberAccess } from "@/shared/lib/recent-access";
import { CampaignDeleteAction } from "@/features/campaigns/CampaignDeleteAction";
import { MediaFrame } from "@/components/layout/ArchiveSurface";
import {
	CampaignBackLink,
	CampaignStatus,
} from "@/features/campaigns/CampaignArchiveLayout";
import {
	campaignArt,
	campaignPaperFrame,
	campaignPrimaryAction,
	campaignSecondaryAction,
	campaignSectionLabel,
} from "@/features/campaigns/campaign-visuals";
import { CampaignMasterLibrary } from "@/features/campaigns/CampaignMasterLibrary";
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
		<div className="mx-auto max-w-[1640px] space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3 font-serif text-lg text-(--muted)">
				<span className="min-w-0 wrap-anywhere">
					Campanhas / <span className="text-(--ink)">{item.name}</span>
				</span>
				<CampaignBackLink />
			</div>
			<MediaFrame
				src={item.coverImageUrl || campaignArt(system?.slug, true)}
				alt={
					item.coverImageUrl
						? "Capa da campanha"
						: "Ilustração do sistema da campanha"
				}
				priority
				tone={item.coverImageUrl ? "photo" : "archive"}
				className={`rounded-none! min-h-48 ${campaignPaperFrame}`}
			>
				<div className="relative flex min-h-48 flex-col justify-center gap-3 p-5 text-[color:var(--archive-photo-ink,#f1e2c9)] sm:p-7">
					{!item.coverImageUrl && (
						<span className="self-start border border-[color:var(--archive-paper,#a28d72)] bg-[color:var(--archive-dossier,#191714)]/95 px-2 py-1 font-mono text-[10px] text-[color:var(--archive-photo-ink,#f1e2c9)]">
							Ilustração do sistema · sem capa
						</span>
					)}
					<h1 className="max-w-[70%] wrap-anywhere font-serif text-4xl font-semibold leading-none tracking-tight sm:text-6xl">
						{item.name}
					</h1>
					<div className="flex flex-wrap items-center gap-3 font-serif text-xl italic">
						<span>{system?.name ?? "Sistema indisponível"}</span>
						<CampaignStatus status={item.status} />
					</div>
					<span aria-hidden="true" className="h-[3px] w-24 bg-(--accent)" />
					{can("combat") && system?.slug === "ordem-paranormal" && (
						<Link
							to="/campaigns/$campaignId/master"
							params={{ campaignId: item.id }}
							className={`mt-1 self-start ${campaignPrimaryAction}`}
						>
							<NexusEncyclopediaIcon aria-hidden="true" className="size-6" />
							Abrir painel do mestre
							<PiCaretRightThin aria-hidden="true" className="size-5" />
						</Link>
					)}
				</div>
			</MediaFrame>
			<div
				className={`grid items-start gap-5 ${can("master") ? "@min-[52rem]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]" : ""}`}
			>
				{can("master") && (
					<div className="min-w-0 space-y-5">
						{item.settings.assistedLevelUp && sheets.data && (
							<CampaignLevelUpPanel campaign={item} items={sheets.data} />
						)}
						<section>
							<div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-y border-(--edge) py-2">
								<h2 className={campaignSectionLabel}>
									Personagens da campanha
								</h2>
								{can("linked") && can("sheets") && (
									<Link
										to="/characters/new"
										search={{ campaignId: item.id, systemId: item.systemId }}
										className={campaignSecondaryAction}
									>
										<PiPlusThin aria-hidden="true" className="size-5" />
										Adicionar personagem
									</Link>
								)}
							</div>
							{sheets.isPending ? (
								<RpgSkeleton />
							) : sheets.isError ? (
								<RpgErrorState
									error={sheets.error}
									retry={() => void sheets.refetch()}
								/>
							) : (
								<CampaignRosterList
									items={sheets.data.filter((sheet) => !sheet.npc)}
									campaign={item.id}
								/>
							)}
						</section>
						{system?.slug === "ordem-paranormal" && (
							<section className="space-y-3">
								<div className="flex flex-wrap items-center justify-between gap-2 border-y border-(--edge) py-2">
									<h2 className={campaignSectionLabel}>NPCs da campanha</h2>
									{item.status === "active" && (
										<CampaignNPCs
											key={item.id}
											campaign={item}
											system={system}
										/>
									)}
								</div>
								{sheets.isPending ? (
									<RpgSkeleton />
								) : sheets.isError ? (
									<RpgErrorState
										error={sheets.error}
										retry={() => void sheets.refetch()}
									/>
								) : sheets.data.some((sheet) => sheet.npc) ? (
									<CampaignRosterList
										items={sheets.data.filter((sheet) => sheet.npc)}
										campaign={item.id}
									/>
								) : (
									<p className="border border-dashed border-(--edge) px-4 py-5 font-serif text-lg italic text-(--muted)">
										Nenhum NPC com ficha nesta campanha. Os NPCs rápidos ficam
										apenas na cena.
									</p>
								)}
							</section>
						)}
					</div>
				)}
				<div
					className={`min-w-0 space-y-5 ${can("master") ? "@min-[52rem]:border-l @min-[52rem]:border-(--edge) @min-[52rem]:pl-5" : ""}`}
				>
					<CampaignInviteCode key={item.id} code={item.inviteCode} />
					<CampaignRulesEditor campaign={item} />
					{can("master") && <CampaignMasterLibrary campaignId={item.id} />}
					{can("master") && <CampaignOperations campaignId={item.id} />}
					<section className="border-y border-(--edge) py-3">
						<h2
							className={`border-b border-(--edge) pb-2 ${campaignSectionLabel}`}
						>
							Sinopse do registro
						</h2>
						<p className="mt-3 max-w-3xl wrap-anywhere whitespace-pre-wrap font-serif text-xl leading-snug italic text-(--ink)">
							{item.description || "Esta campanha ainda não tem uma descrição."}
						</p>
					</section>
					<div className="flex justify-end border-t border-(--edge) pt-3">
						<CampaignDeleteAction campaign={item} />
					</div>
				</div>
			</div>
		</div>
	);
}
