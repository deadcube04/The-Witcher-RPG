import {
	NexusBestiaryIcon,
	NexusEncyclopediaIcon,
	NexusSheetIcon,
} from "@/components/primitives/NexusFieldIcon";
import { allowed, can } from "@/shared/api/access";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
	PiArrowRightThin,
	PiPlusThin,
	PiArrowsLeftRightThin,
} from "react-icons/pi";
import { RpgErrorState, RpgSkeleton } from "@/components/feedback/RemoteState";
import { MediaFrame } from "@/components/layout/ArchiveSurface";
import {
	RecentCampaigns,
	RecentCharacters,
} from "@/features/home/HomeRecentSections";
import { activeQuery } from "@/features/combat/queries";
import { queries } from "@/shared/api/queries";
import { systemArt } from "@/shared/lib/system-art";
import { readRecentAccess } from "@/shared/lib/recent-access";

export function HomePage() {
	const combat = useQuery({ ...activeQuery, enabled: can("combat") }).data
		?.scene;
	const campaigns = useQuery(queries.campaigns);
	const characters = useQuery(queries.characters);
	const preferences = useQuery(queries.preferences);
	const systems = useQuery(queries.systems);
	const [recent] = useState(readRecentAccess);
	if (
		campaigns.isPending ||
		characters.isPending ||
		preferences.isPending ||
		systems.isPending
	)
		return <RpgSkeleton />;
	const error =
		campaigns.error ?? characters.error ?? preferences.error ?? systems.error;
	if (error)
		return (
			<RpgErrorState
				error={error}
				retry={() => {
					void campaigns.refetch();
					void characters.refetch();
					void preferences.refetch();
					void systems.refetch();
				}}
			/>
		);
	const active = systems.data?.find(
		(system) => system.id === preferences.data?.activeSystemId,
	);
	const latestCampaigns = [...(campaigns.data ?? [])]
		.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
		.slice(0, 3);
	const latestCharacters = [...(characters.data ?? [])]
		.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
		.slice(0, 4);
	const campaign =
		recent?.kind === "campaigns"
			? campaigns.data?.find((item) => item.id === recent.id)
			: undefined;
	const character =
		recent?.kind === "characters"
			? characters.data?.find((item) => item.id === recent.id)
			: undefined;
	const last = campaign ?? character;
	const system = last
		? systems.data?.find((item) => item.id === last.systemId)
		: active;
	const destination =
		last && recent
			? `/${recent.kind}/${last.id}`
			: can("campaigns")
				? "/campaigns/new"
				: allowed("/characters")
					? "/characters"
					: "/settings/profile";

	return (
		<div className="mx-auto max-w-[1640px] space-y-4">
			<header className="pb-1">
				<p className="font-mono text-xs uppercase tracking-[0.17em] text-(--muted)">
					Início / Sua mesa de jogo
				</p>
				<h1 className="mt-2 font-serif text-4xl font-semibold tracking-tight md:text-[3.35rem] leading-none">
					Sua mesa de jogo
				</h1>
				<span
					aria-hidden="true"
					className="mt-2 block h-[3px] w-24 bg-(--accent)"
				/>
			</header>
			{combat && (
				<Link
					className="flex flex-wrap justify-between gap-3 border-y border-(--edge) py-4 font-semibold text-(--accent)"
					to="/campaigns/$campaignId/master"
					params={{ campaignId: combat.campaignId }}
					search={{ sceneId: combat.id }}
				>
					<span>
						Combate em andamento · {combat.campaignName} / {combat.name}
					</span>
					<span>Voltar à rodada {combat.round} →</span>
				</Link>
			)}
			<div className="grid gap-5 @min-[48rem]:grid-cols-[minmax(0,1fr)_minmax(14rem,0.35fr)]">
				<MediaFrame
					src={
						active?.slug === "ordem-paranormal"
							? "/textures/nexus-archive-hero.webp"
							: systemArt(system?.slug)
					}
					alt=""
					priority
					tone={active?.slug === "ordem-paranormal" ? "archive" : "photo"}
					className="rounded-sm! border-[6px] border-(--edge) [border-image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))_30_stretch] [[data-color-mode=light]_&]:border-2 [[data-color-mode=light]_&]:[border-image:none]"
				>
					<div className="flex min-h-64 flex-col items-start justify-center gap-3 p-6 text-[color:var(--archive-photo-ink,#f3dfc5)] sm:min-h-[20rem] lg:px-8 lg:py-5">
						<span className="bg-[color:var(--archive-label,#ac9677)] bg-[url('/textures/archive-grain.svg')] bg-blend-multiply px-3 py-1 font-mono text-sm font-semibold tracking-widest text-[color:var(--archive-label-ink,#151311)]">
							CAP. I
						</span>
						<h2 className="max-w-[19ch] font-serif text-[3.5rem] font-semibold leading-none tracking-tight wrap-anywhere lg:text-[4.1rem]">
							NEXUS
						</h2>
						<p className="max-w-[30ch] font-serif text-xl leading-[1.2] text-[color:var(--archive-photo-ink,#f1e2c9)]">
							Organize suas campanhas, crie personagens, consulte referências e
							mantenha sua mesa de jogo em um só lugar.
						</p>
						<Link
							to={can("campaigns") ? "/campaigns/new" : destination}
							className="mt-2 inline-flex min-h-12 items-center gap-3 rounded-xs font-serif text-xl bg-[color:var(--archive-action,var(--accent))] px-5 font-semibold text-[color:var(--archive-action-ink,var(--on-accent))] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4"
						>
							{can("campaigns")
								? "Criar campanha"
								: last
									? "Retomar sessão"
									: allowed("/characters")
										? "Abrir fichas"
										: "Abrir perfil"}
							<PiArrowRightThin aria-hidden="true" className="size-5" />
						</Link>
						{last && can("campaigns") && (
							<Link
								to={destination}
								className="mt-1 flex max-w-full items-center gap-2 font-serif text-lg text-[color:var(--archive-photo-ink,#f1e2c9)] underline underline-offset-4 hover:text-white"
							>
								Retomar: <span className="truncate">{last.name}</span>
								<PiArrowRightThin
									aria-hidden="true"
									className="size-5 shrink-0"
								/>
							</Link>
						)}
					</div>
				</MediaFrame>
				<section
					className="flex flex-col justify-start border-l border-(--edge) pl-4 py-1"
					aria-label="Ações rápidas"
				>
					<h2 className="mb-1 border-b-2 border-(--edge) pb-2 font-serif text-[1.85rem] font-semibold leading-none">
						Atalhos da mesa
					</h2>
					<div className="divide-y divide-(--edge)/60">
						{(
							[
								["/encyclopedia", "Enciclopédia", NexusEncyclopediaIcon],
								["/bestiary", "Bestiário", NexusBestiaryIcon],
								["/campaigns/new", "Nova campanha", PiPlusThin],
								["/characters/new", "Novo personagem", NexusSheetIcon],
							] as const
						)
							.filter(([to]) => allowed(to))
							.map(([to, label, Icon]) => (
								<Link
									key={to}
									to={to}
									className="flex min-h-12 items-center gap-3 font-serif text-xl hover:text-(--accent) focus-visible:outline-2"
								>
									<Icon aria-hidden="true" className="size-6 shrink-0" />
									{label}
									<PiArrowRightThin
										aria-hidden="true"
										className="ml-auto size-5 shrink-0 text-(--accent)"
									/>
								</Link>
							))}
					</div>
					<Link
						to="/settings/systems"
						className="flex min-h-12 items-center gap-3 border-t border-(--edge)/60 font-serif text-xl hover:text-(--accent) focus-visible:outline-2"
					>
						<PiArrowsLeftRightThin
							aria-hidden="true"
							className="size-6 shrink-0"
						/>
						Trocar sistema ativo
						<PiArrowRightThin
							aria-hidden="true"
							className="ml-auto size-5 shrink-0 text-(--accent)"
						/>
					</Link>
				</section>
			</div>
			<div className="grid gap-5 border-t-2 border-(--edge)/60 pt-3 @min-[44rem]:grid-cols-2 @min-[44rem]:divide-x @min-[44rem]:divide-(--edge)/50">
				{can("campaigns") && <RecentCampaigns items={latestCampaigns} />}
				{allowed("/characters") && (
					<RecentCharacters items={latestCharacters} />
				)}
			</div>
		</div>
	);
}
