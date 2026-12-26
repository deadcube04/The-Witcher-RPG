import { allowed, can } from "@/shared/api/access";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { PiArrowRightThin, PiPlusThin, PiSparkleThin } from "react-icons/pi";
import { RpgErrorState, RpgSkeleton } from "@/components/feedback/RemoteState";
import {
	ArchiveEyebrow,
	ArchivePanel,
	MediaFrame,
} from "@/components/layout/ArchiveSurface";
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
		<div className="mx-auto max-w-[1480px] space-y-7">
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
			<div className="grid gap-5 @min-[48rem]:grid-cols-[minmax(0,1fr)_17rem]">
				<MediaFrame
					src={campaign?.coverImageUrl || systemArt(system?.slug)}
					alt=""
					priority
				>
					<div className="flex min-h-52 flex-col sm:min-h-72 items-start justify-end gap-4 p-6 text-white lg:p-8">
						<ArchiveEyebrow>{system?.name ?? "Nexus"}</ArchiveEyebrow>
						<h1 className="max-w-[19ch] font-serif text-4xl font-semibold leading-none tracking-tight wrap-anywhere lg:text-5xl">
							{last?.name ?? "Sua mesa de jogo"}
						</h1>
						<Link
							to={destination}
							className="mt-2 inline-flex min-h-11 items-center gap-4 rounded-lg bg-(--accent) px-5 font-semibold text-(--on-accent) hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4"
						>
							{last
								? "Retomar sessão"
								: can("campaigns")
									? "Criar campanha"
									: allowed("/characters")
										? "Abrir fichas"
										: "Abrir perfil"}
							<PiArrowRightThin aria-hidden="true" className="size-5" />
						</Link>
					</div>
				</MediaFrame>
				<ArchivePanel
					className="flex flex-col justify-center px-5 py-4"
					label="Ações rápidas"
				>
					<h2 className="mb-2 flex items-center gap-2 font-serif text-2xl font-semibold">
						<PiSparkleThin
							aria-hidden="true"
							className="size-6 text-(--accent)"
						/>
						Atalhos da mesa
					</h2>
					<div className="divide-y divide-(--edge)/60">
						{(
							[
								["/encyclopedia", "Enciclopédia", PiArrowRightThin],
								["/bestiary", "Bestiário", PiArrowRightThin],
								["/campaigns/new", "Nova campanha", PiPlusThin],
								["/characters/new", "Novo personagem", PiPlusThin],
							] as const
						)
							.filter(([to]) => allowed(to))
							.map(([to, label, Icon]) => (
								<Link
									key={to}
									to={to}
									className="flex min-h-11 items-center justify-between gap-3 text-sm hover:text-(--accent) focus-visible:outline-2"
								>
									{label}
									<Icon aria-hidden="true" className="size-5 text-(--accent)" />
								</Link>
							))}
					</div>
					<Link
						to="/settings/systems"
						className="mt-3 text-sm text-(--muted) underline underline-offset-4 hover:text-(--accent)"
					>
						Trocar sistema ativo
					</Link>
				</ArchivePanel>
			</div>
			<div className="grid gap-7 @min-[44rem]:grid-cols-2">
				{can("campaigns") && <RecentCampaigns items={latestCampaigns} />}
				{allowed("/characters") && (
					<RecentCharacters items={latestCharacters} />
				)}
			</div>
		</div>
	);
}
