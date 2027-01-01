import { CampaignOperations } from "@/features/campaigns/CampaignOperations";
import { ArchiveImage } from "@/components/media/ArchiveImage";
import {
	NexusAttackIcon,
	NexusEncyclopediaIcon,
} from "@/components/primitives/NexusFieldIcon";
import {
	PiArrowLeftBold,
	PiArrowRightBold,
	PiCaretDownBold,
	PiCheckCircle,
} from "react-icons/pi";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearch } from "@tanstack/react-router";
import { queries } from "@/shared/api/queries";
import { ApiError } from "@/shared/api/client";
import { combatApi } from "@/shared/api/combat";
import { combatSearch } from "@/shared/contracts/combat";
import { activeQuery, sceneQuery } from "@/features/combat/queries";
import { useCombatCommand } from "@/features/combat/useCombatCommand";
import { useCombatSync } from "@/features/combat/useCombatSync";
import { CombatBoard } from "@/features/combat/CombatBoard";
import { QuickSceneForm } from "@/features/combat/QuickSceneForm";
import { RpgButton } from "@/components/primitives/RpgControls";
import { RpgErrorState, RpgSkeleton } from "@/components/feedback/RemoteState";
const path = "/campaigns/$campaignId/master";
function PastScenes({ campaignId }: { campaignId: string }) {
	const list = useInfiniteQuery({
		queryKey: ["combat", "list", campaignId],
		initialPageParam: "",
		queryFn: ({ pageParam, signal }) =>
			combatApi.list(campaignId, pageParam, signal),
		getNextPageParam: (p) => p.nextCursor || undefined,
	});
	return (
		<details className="group/past border-y-2 border-(--edge) bg-(--surface)/65">
			<summary className="flex min-h-14 list-none items-center gap-3 px-4 font-serif text-xl font-semibold hover:bg-(--surface-raised)">
				<NexusEncyclopediaIcon size={20} />
				Combates da campanha
				<PiCaretDownBold className="ml-auto group-open/past:rotate-180" />
			</summary>
			<div className="divide-y divide-(--edge)/50 px-4 pb-4 text-sm">
				{list.isPending ? (
					"Buscando registros…"
				) : list.isError ? (
					<RpgButton secondary onClick={() => void list.refetch()}>
						Tentar novamente
					</RpgButton>
				) : (
					list.data.pages.map((p) =>
						p.items.length ? (
							p.items.map((item) => (
								<Link
									key={item.id}
									className="flex min-h-12 flex-wrap items-center gap-2 px-3 py-2 hover:bg-(--surface-raised) hover:text-(--accent)"
									to={path}
									params={{ campaignId }}
									search={{ sceneId: item.id }}
								>
									{item.name} ·{" "}
									{new Date(item.startedAt).toLocaleString("pt-BR")} ·{" "}
									{item.endedAt ? "Encerrado" : "Em andamento"}
									<PiArrowRightBold className="ml-auto" />
								</Link>
							))
						) : (
							<p key="empty">Nenhum combate registrado.</p>
						),
					)
				)}
				{list.hasNextPage && (
					<RpgButton secondary onClick={() => void list.fetchNextPage()}>
						Mais combates
					</RpgButton>
				)}
			</div>
		</details>
	);
}
export function CombatPage() {
	const { campaignId = "" } = useParams({ strict: false });
	return <CampaignTable key={campaignId} campaignId={campaignId} />;
}
function CampaignTable({ campaignId }: { campaignId: string }) {
	const { sceneId } = combatSearch.parse(useSearch({ strict: false }));

	const campaign = useQuery(queries.campaign(campaignId));
	const systems = useQuery(queries.systems);
	const active = useQuery(activeQuery);
	const lookup = useQuery(sceneQuery(sceneId ?? ""));
	const writes = useCombatCommand(campaignId);
	const other = active.data?.scene;
	const setupConflict =
		!sceneId &&
		writes.error instanceof ApiError &&
		writes.error.code === "CONFLICT" &&
		writes.startConflict;
	const scene = setupConflict
		? null
		: sceneId
			? lookup.data
			: other?.campaignId === campaignId
				? other
				: null;
	const offline = useCombatSync(scene);
	if (
		campaign.isPending ||
		systems.isPending ||
		(!sceneId && active.isPending) ||
		(sceneId && lookup.isPending)
	)
		return <RpgSkeleton />;
	const error =
		campaign.error ?? systems.error ?? (sceneId ? lookup.error : active.error);
	if (error && !scene)
		return (
			<RpgErrorState
				error={error}
				retry={() => {
					void campaign.refetch();
					void systems.refetch();
					void active.refetch();
					if (sceneId) void lookup.refetch();
				}}
			/>
		);
	const system = systems.data?.find((s) => s.id === campaign.data?.systemId);
	if (
		system?.slug !== "ordem-paranormal" ||
		(scene && scene.campaignId !== campaignId)
	)
		return <RpgErrorState error={new ApiError("COMBAT_NOT_FOUND")} />;
	const conflict =
		writes.error instanceof ApiError && writes.error.code === "CONFLICT";
	return (
		<div className="mx-auto max-w-[1640px] space-y-5 text-(--ink) tabular-nums [&_a]:cursor-pointer [&_button:enabled]:cursor-pointer [&_button:disabled]:cursor-not-allowed [&_summary]:cursor-pointer [&_button:focus-visible]:outline-2 [&_a:focus-visible]:outline-2 [&_summary:focus-visible]:outline-2 [&_summary:hover]:text-(--accent) [&_button:active:enabled]:brightness-90">
			<header className="relative isolate overflow-hidden border-b-2 border-(--edge) px-1 pb-4 pt-1 sm:pb-5">
				<ArchiveImage
					src="/textures/nexus-archive-header.webp"
					alt=""
					aria-hidden="true"
					className="pointer-events-none absolute inset-y-0 right-0 -z-20 h-full w-3/5 object-cover object-right opacity-80"
				/>
				<span
					aria-hidden="true"
					className="absolute inset-0 -z-10 bg-linear-to-r from-(--canvas) from-30% via-(--canvas)/80 via-55% to-transparent"
				/>
				<Link
					className="inline-flex min-h-11 items-center gap-2 px-1 font-serif text-base font-semibold hover:text-(--accent) hover:underline underline-offset-4"
					to="/campaigns/$campaignId"
					params={{ campaignId }}
					title="Voltar à campanha"
				>
					<PiArrowLeftBold />
					Voltar
				</Link>
				<div className="mt-2 flex flex-wrap items-end justify-between gap-3">
					<div className="min-w-0 flex-1">
						<h1 className="font-serif text-4xl font-semibold leading-none tracking-tight @min-[50rem]:text-5xl">
							{scene?.name ?? (other ? "Painel do mestre" : "Cena rápida")}
						</h1>
						<p className="mt-2 font-serif text-lg italic text-(--muted)">
							{campaign.data?.name}
							<span className="hidden sm:inline"> · {system.name}</span>
						</p>
					</div>
					{scene?.status === "active" &&
						!error &&
						!offline &&
						!writes.error && (
							<span
								className="flex items-center gap-2 border border-(--edge) bg-(--canvas) px-3 py-2 font-mono text-xs text-(--muted)"
								role="status"
							>
								<PiCheckCircle className="text-lg text-(--success)" />
								{writes.busy ? "Salvando…" : "Salvo"}
							</span>
						)}
				</div>
			</header>
			{other && other.id !== scene?.id && (
				<Link
					to={path}
					params={{ campaignId: other.campaignId }}
					search={{ sceneId: other.id }}
					className="flex flex-wrap items-center gap-4 border-2 border-(--accent)/60 bg-(--surface) bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] bg-size-[100%_100%] bg-blend-soft-light p-4 hover:border-(--accent)"
				>
					<NexusAttackIcon size={28} className="text-(--accent)" />
					<div className="min-w-0 flex-1">
						<strong className="block wrap-anywhere">{other.name}</strong>
						<p className="text-sm text-(--muted)">
							Combate em andamento em {other.campaignName} · Rodada{" "}
							{other.round}
						</p>
					</div>
					<span className="inline-flex items-center gap-2 font-semibold text-(--accent)">
						Voltar ao combate <PiArrowRightBold />
					</span>
				</Link>
			)}
			{(offline ||
				error ||
				writes.error ||
				writes.uncertain ||
				(!scene && writes.busy)) && (
				<div
					role="status"
					className="sticky top-[56px] z-20 border-y-2 border-(--accent) bg-(--surface-raised) px-4 py-3 text-sm font-semibold"
				>
					{offline || error
						? "Reconectando · dados podem estar desatualizados. "
						: ""}
					{writes.status === "pending" ? (
						"Salvando…"
					) : writes.uncertain ? (
						<>
							<span>
								{writes.restoring
									? "Confirmação pendente desta campanha. "
									: "Resposta pendente. "}
							</span>
							<RpgButton secondary onClick={writes.retry}>
								Repetir confirmação
							</RpgButton>
						</>
					) : conflict ? (
						"Conflito de versão. Confira a mesa atualizada e refaça a prévia."
					) : (
						writes.error?.message
					)}
				</div>
			)}
			{scene ? (
				<CombatBoard
					key={scene.id}
					scene={scene}
					send={writes.send(scene)}
					busy={writes.busy}
				/>
			) : (
				(!other || conflict) && (
					<QuickSceneForm
						key={campaignId}
						busy={writes.busy || !!other}
						campaignId={campaignId}
						submit={(input, done) => writes.start(campaignId, input, done)}
					/>
				)
			)}
			{scene?.status === "ended" && (
				<Link
					className="inline-flex min-h-11 items-center bg-(--accent) px-4 font-semibold text-(--on-accent) hover:brightness-110"
					to={path}
					params={{ campaignId }}
					search={{}}
				>
					{other ? "Voltar ao painel" : "Nova cena rápida"}
				</Link>
			)}
			<PastScenes campaignId={campaignId} />
			<CampaignOperations campaignId={campaignId} />
		</div>
	);
}
