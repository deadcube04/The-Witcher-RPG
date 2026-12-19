import {
	PiArrowLeftBold,
	PiArrowRightBold,
	PiCaretDownBold,
	PiBooks,
	PiCheckCircle,
	PiSword,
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
		<details className="group/past rounded-xl border border-(--edge)/65 bg-(--surface)">
			<summary className="flex min-h-14 list-none items-center gap-3 rounded-xl px-5 font-semibold hover:bg-(--surface-raised)">
				<PiBooks size={20} />
				Combates da campanha
				<PiCaretDownBold className="ml-auto group-open/past:rotate-180" />
			</summary>
			<div className="space-y-2 px-5 pb-4 text-sm">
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
									className="flex min-h-12 items-center gap-2 rounded-lg px-3 hover:bg-(--surface-raised) hover:text-(--accent)"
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
		<div className="mx-auto max-w-[1480px] space-y-4 text-(--ink) tabular-nums [&_a]:cursor-pointer [&_button:enabled]:cursor-pointer [&_button:disabled]:cursor-not-allowed [&_summary]:cursor-pointer [&_button:focus-visible]:outline-2 [&_a:focus-visible]:outline-2 [&_summary:focus-visible]:outline-2 [&_summary:hover]:text-(--accent) [&_button:active:enabled]:brightness-90">
			<header className="flex flex-wrap items-center gap-3">
				<Link
					className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-(--edge) bg-(--surface) px-4 text-sm font-semibold hover:border-(--accent) hover:text-(--accent)"
					to="/campaigns/$campaignId"
					params={{ campaignId }}
					title="Voltar à campanha"
				>
					<PiArrowLeftBold />
					Voltar
				</Link>
				<div className="min-w-32 flex-1 px-1">
					<h1 className="font-serif text-3xl font-semibold leading-tight">
						{scene?.name ?? (other ? "Painel do mestre" : "Cena rápida")}
					</h1>
					<p className="text-sm text-(--muted)">
						{campaign.data?.name}
						<span className="hidden sm:inline"> · {system.name}</span>
					</p>
				</div>
				{scene?.status === "active" && !error && !offline && !writes.error && (
					<span
						className="flex items-center gap-2 text-sm text-(--muted)"
						role="status"
					>
						<PiCheckCircle className="text-lg text-(--success)" />
						{writes.busy ? "Salvando…" : "Salvo"}
					</span>
				)}
			</header>
			{other && other.id !== scene?.id && (
				<Link
					to={path}
					params={{ campaignId: other.campaignId }}
					search={{ sceneId: other.id }}
					className="flex flex-wrap items-center gap-4 rounded-xl border border-(--edge) bg-(--surface) p-5 hover:border-(--accent)"
				>
					<PiSword size={28} className="text-(--accent)" />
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
					className="sticky top-[45px] z-20 rounded-lg border border-(--edge) bg-(--surface-raised) px-4 py-3 text-sm font-semibold"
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
					className="inline-flex min-h-11 items-center rounded-lg bg-(--accent) px-4 font-semibold text-(--on-accent) hover:brightness-110"
					to={path}
					params={{ campaignId }}
					search={{}}
				>
					{other ? "Voltar ao painel" : "Nova cena rápida"}
				</Link>
			)}
			<PastScenes campaignId={campaignId} />
		</div>
	);
}
