import { Link } from "@tanstack/react-router";
import { PiCaretRightThin } from "react-icons/pi";
import { MediaFrame } from "@/components/layout/ArchiveSurface";
import { RpgEmptyState } from "@/components/feedback/RemoteState";
import type { Campaign } from "@/shared/contracts/campaign";
import type { RpgSystem } from "@/shared/contracts/rpg-system";
import { CampaignDeleteAction } from "@/features/campaigns/CampaignDeleteAction";
import { CampaignStatus } from "@/features/campaigns/CampaignArchiveLayout";
import {
	campaignArt,
	campaignPaperFrame,
	campaignPrimaryAction,
} from "@/features/campaigns/campaign-visuals";

export function CampaignList({
	campaigns,
	systems,
}: {
	campaigns: Campaign[];
	systems: RpgSystem[];
}) {
	if (!campaigns.length)
		return (
			<RpgEmptyState title="Nenhuma campanha encontrada">
				<p>Ajuste os filtros ou comece uma nova história.</p>
				<Link to="/campaigns/new" className="underline">
					Criar campanha
				</Link>
			</RpgEmptyState>
		);
	const [featured, ...remaining] = [...campaigns].sort((a, b) =>
		b.updatedAt.localeCompare(a.updatedAt),
	);
	const featuredSystem = systems.find((item) => item.id === featured.systemId);
	return (
		<div className="grid items-start gap-5 @min-[48rem]:grid-cols-[minmax(0,1.5fr)_minmax(18rem,1fr)]">
			<section
				aria-label="Campanha mais recente"
				className={`min-w-0 bg-(--surface) ${campaignPaperFrame}`}
			>
				<MediaFrame
					src={featured.coverImageUrl || campaignArt(featuredSystem?.slug)}
					alt={
						featured.coverImageUrl
							? "Capa da campanha"
							: "Ilustração do sistema da campanha"
					}
					priority
					tone="archive"
					className="h-[clamp(9rem,26vh,15rem)] rounded-none! ring-0!"
				>
					{!featured.coverImageUrl && (
						<span className="absolute left-3 top-3 max-w-[calc(100%-1.5rem)] border border-[color:var(--archive-paper,#a28d72)] bg-[color:var(--archive-dossier,#191714)]/95 px-2 py-1 font-mono text-xs text-[color:var(--archive-photo-ink,#f1e2c9)]">
							Ilustração do sistema · sem capa
						</span>
					)}
				</MediaFrame>
				<div className="relative isolate border-t border-(--edge) p-4 before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] before:bg-cover before:bg-center before:opacity-45 before:mix-blend-soft-light [[data-theme=neutral]_&]:before:opacity-20 [[data-theme=neutral]_&]:before:mix-blend-soft-light [[data-color-mode=light]_&]:before:bg-[url('/textures/archive-grain.svg')] [[data-color-mode=light]_&]:before:opacity-10 [[data-color-mode=light]_&]:before:mix-blend-soft-light sm:p-5">
					<p className="mb-2 font-mono text-xs uppercase tracking-[.16em] text-(--muted)">
						Registro mais recente
					</p>
					<h2 className="wrap-anywhere font-serif text-4xl font-semibold leading-none text-(--ink) sm:text-5xl">
						{featured.name}
					</h2>
					<div className="mt-3 flex flex-wrap items-center gap-3 font-serif text-lg text-(--muted)">
						<span>{featuredSystem?.name ?? "Sistema indisponível"}</span>
						<CampaignStatus status={featured.status} />
					</div>
					<div className="mt-3 flex flex-wrap items-end justify-between gap-3 border-b border-(--edge) pb-4">
						<p className="min-w-0 flex-1 basis-56 line-clamp-3 font-serif text-lg leading-snug italic text-(--ink)">
							{featured.description || "Uma história ainda por escrever."}
						</p>
						<Link
							to={`/campaigns/${featured.id}`}
							className={campaignPrimaryAction}
						>
							<PiCaretRightThin aria-hidden="true" className="size-5" />
							Abrir campanha
						</Link>
					</div>
				</div>
			</section>
			<section
				aria-label="Outras campanhas"
				className="min-w-0 border-l border-(--edge)/70 pl-4 @min-[48rem]:pl-5"
			>
				<h2 className="border-b-2 border-(--edge) pb-2 font-serif text-3xl font-semibold">
					Índice de campanhas
				</h2>
				{remaining.length ? (
					<ul className="divide-y divide-(--edge)">
						{remaining.map((campaign, index) => {
							const system = systems.find(
								(item) => item.id === campaign.systemId,
							);
							return (
								<li
									key={campaign.id}
									className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 border-b border-(--edge) py-4"
								>
									<span
										aria-hidden="true"
										className="border-r border-(--edge) pr-3 font-serif text-xl font-semibold tabular-nums text-(--muted)"
									>
										{String(index + 1).padStart(2, "0")}.
									</span>
									<div className="min-w-0">
										<Link
											to={`/campaigns/${campaign.id}`}
											className="group block focus-visible:outline-2"
										>
											<span className="flex items-start justify-between gap-3">
												<span className="min-w-0 wrap-anywhere font-serif text-3xl font-semibold leading-none group-hover:text-(--accent)">
													{campaign.name}
												</span>
												<PiCaretRightThin
													aria-hidden="true"
													className="size-6 shrink-0 text-(--muted)"
												/>
											</span>
											<span className="mt-2 flex flex-wrap items-center gap-2 font-serif text-base text-(--muted)">
												<span>{system?.name ?? "Sistema indisponível"}</span>
												<CampaignStatus status={campaign.status} />
											</span>
											<p className="mt-2 line-clamp-3 font-serif text-lg leading-snug italic text-(--ink)">
												{campaign.description ||
													"Uma história ainda por escrever."}
											</p>
										</Link>
										<div className="mt-2 flex justify-end">
											<CampaignDeleteAction campaign={campaign} />
										</div>
									</div>
								</li>
							);
						})}
					</ul>
				) : (
					<p className="py-5 font-serif text-lg italic text-(--muted)">
						Nenhuma outra campanha encontrada.
					</p>
				)}
			</section>
		</div>
	);
}
