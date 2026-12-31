import { useInfiniteQuery } from "@tanstack/react-query";
import { useSearch, useNavigate } from "@tanstack/react-router";
import { RpgButton, RpgSelect } from "@/components/primitives/RpgControls";
import { combatApi } from "@/shared/api/combat";
import {
	combatSearch,
	type Scene,
	type CombatEvent,
} from "@/shared/contracts/combat";
import { EventDetails } from "@/features/combat/ActionPreview";
import { lifeLabel, type Open } from "@/features/combat/draft";
const labels = {
	addParticipant: "Reforço",
	withdraw: "Saída",
	advance: "Próxima vez",
	selectTurn: "Vez corrigida",
	reorder: "Ordem alterada",
	applyEffect: "Efeito aplicado",
	changeEffect: "Duração alterada",
	removeEffect: "Efeito retirado",
	deathResult: "Teste de morte",
	adjustResource: "Ajuste",
	heal: "Cura",
	sheet: "Ajuste pela ficha",
	resolveAction: "Ação",
	correctEvent: "Correção",
	end: "Encerramento",
};
function title(e: CombatEvent) {
	const a = e.action;
	if (!a || e.correctedId) return labels[e.kind];
	return [
		a.reaction ? "Reação" : "",
		a.type === "ritual"
			? "Ritual"
			: a.outcome === "miss"
				? "Tentativa · erro"
				: a.outcome === "hit"
					? "Acerto"
					: "Habilidade",
		a.name,
	]
		.filter(Boolean)
		.join(" · ");
}
export function FinalRoster({ scene }: { scene: Scene }) {
	return (
		<section className="space-y-3 border-y-2 border-(--edge) bg-(--surface) bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] bg-size-[100%_100%] bg-blend-soft-light p-5">
			<h2 className="border-b border-(--edge) pb-3 font-serif text-3xl">
				Combate encerrado · {scene.round} rodadas
			</h2>
			<p>
				{new Date(scene.startedAt).toLocaleString("pt-BR")} —{" "}
				{scene.endedAt && new Date(scene.endedAt).toLocaleString("pt-BR")}
			</p>
			<ul className="divide-y divide-(--edge)">
				{scene.participants.map((p) => {
					const initial = scene.initial?.find((v) => v.id === p.id);
					return (
						<li
							key={p.id}
							className="flex flex-wrap items-baseline justify-between gap-3 py-3"
						>
							<strong>
								{p.name} · {lifeLabel[p.status]} {p.withdrawn && "· Saiu"}
							</strong>
							{Object.entries(p.resources).map(([key, b]) => {
								const old =
									initial &&
									Object.entries(initial.resources).find(
										([k]) => k === key,
									)?.[1];
								return (
									<span key={key} className="font-mono">
										{key} {old ? `${old.current}/${old.maximum}` : "Reforço"} →{" "}
										{b.current}/{b.maximum}
									</span>
								);
							})}
						</li>
					);
				})}
			</ul>
		</section>
	);
}
export function CombatHistory({
	scene,
	open,
	disabled,
}: {
	scene: Scene;
	open: Open;
	disabled: boolean;
}) {
	const search = combatSearch.parse(useSearch({ strict: false }));
	const navigate = useNavigate();
	const filter = (authorId?: string, targetId?: string) =>
		void navigate({
			to: "/campaigns/$campaignId/master",
			params: { campaignId: scene.campaignId },
			search: {
				sceneId: search.sceneId,
				authorId: authorId || undefined,
				targetId: targetId || undefined,
			},
			replace: true,
		});
	const history = useInfiniteQuery({
		queryKey: ["combat", "events", scene.id, search.authorId, search.targetId],
		initialPageParam: "",
		queryFn: ({ pageParam, signal }) => {
			const params = new URLSearchParams();
			if (search.authorId) params.set("authorId", search.authorId);
			if (search.targetId) params.set("targetId", search.targetId);
			if (pageParam) params.set("beforeSequence", pageParam);
			return combatApi.history(scene.id, params, signal);
		},
		getNextPageParam: (p) => p.nextCursor || undefined,
	});
	const options = [
		{ value: "", label: "Todos" },
		...scene.participants.map((p) => ({ value: p.id, label: p.name })),
	];
	const items = history.data?.pages.flatMap((p) => p.items) ?? [];
	return (
		<section className="space-y-4 p-5 pt-2">
			<div className="grid items-end gap-3 border-y border-(--edge) py-3 sm:grid-cols-3">
				<RpgSelect
					label="Autor"
					options={options}
					value={search.authorId ?? ""}
					onChange={(v) => filter(v, search.targetId)}
				/>
				<RpgSelect
					label="Alvo"
					options={options}
					value={search.targetId ?? ""}
					onChange={(v) => filter(search.authorId, v)}
				/>
				<RpgButton secondary onClick={() => filter()}>
					Limpar filtros
				</RpgButton>
			</div>
			{history.isPending ? (
				"Buscando ações…"
			) : history.isError ? (
				<RpgButton secondary onClick={() => void history.refetch()}>
					Recarregar registros
				</RpgButton>
			) : items.length === 0 ? (
				<p>
					{search.authorId || search.targetId
						? "Nenhum resultado. Limpe os filtros para ver outras ações."
						: "Sem ações. Abra uma ficha e registre um ataque ou ajuste."}
				</p>
			) : null}
			<div className="divide-y divide-(--edge)">
				{items.map((e) => (
					<details className="py-2" key={e.id}>
						<summary className="min-h-11 cursor-pointer px-2 py-3 text-sm hover:bg-(--surface-raised)">
							<span className="mr-3 font-mono text-xs text-(--muted)">
								#{e.sequence} · R{e.round} ·{" "}
								{new Date(e.at).toLocaleTimeString("pt-BR")}
							</span>{" "}
							<strong>{title(e)}</strong> {e.author}{" "}
							{e.results.map((r) => r.name).join(", ")}
						</summary>
						<EventDetails scene={scene} event={e} />
						<p className="mb-2 font-mono text-xs wrap-anywhere">
							Registro {e.id}
						</p>
						{e.entry && (
							<p>
								Entrada de {e.entry.name} ·{" "}
								{Object.entries(e.entry.resources)
									.map(([key, v]) => key + " " + v.current + "/" + v.maximum)
									.join(" · ")}
							</p>
						)}
						{scene.status === "active" &&
							!e.correctedId &&
							(e.action || e.adjustment) && (
								<RpgButton
									secondary
									disabled={disabled}
									onClick={() => {
										if (e.latest?.action)
											open({ eventId: e.id, action: e.latest.action });
										else if (e.latest?.adjustment)
											open({ eventId: e.id, adjustment: e.latest.adjustment });
										else if (e.action)
											open({ eventId: e.id, action: e.action });
										else if (e.adjustment)
											open({ eventId: e.id, adjustment: e.adjustment });
									}}
								>
									{e.latest ? "Rever última correção" : "Corrigir registro"}
								</RpgButton>
							)}
					</details>
				))}
			</div>
			{history.hasNextPage && (
				<RpgButton secondary onClick={() => void history.fetchNextPage()}>
					Registros anteriores
				</RpgButton>
			)}
		</section>
	);
}
