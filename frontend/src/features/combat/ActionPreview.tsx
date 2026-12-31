import { useQuery } from "@tanstack/react-query";
import { RpgButton } from "@/components/primitives/RpgControls";
import { combatApi } from "@/shared/api/combat";
import type { Scene, Intent, CombatEvent } from "@/shared/contracts/combat";
import { command } from "@/features/combat/queries";
import { lifeLabel, sameDefense } from "@/features/combat/draft";
import type { Send } from "@/features/combat/useCombatCommand";
function Results({
	items,
	scene,
}: {
	items: CombatEvent["results"];
	scene: Scene;
}) {
	const name = (id: string) =>
		scene.participants.find((p) => p.id === id)?.name ?? "sem autoria";
	return items.map((r) => (
		<div
			className="space-y-1 border-y border-(--edge) px-3 py-2"
			key={r.id + r.resource}
		>
			<p className="font-semibold">
				{r.name} · {r.resource} {r.before.current}/{r.before.maximum} →{" "}
				{r.after.current}/{r.after.maximum}
			</p>
			{r.parts?.map((p, i) => (
				<p className="text-sm" key={i}>
					{p.suggested && !sameDefense(p.suggested, p.defense)
						? "Ajuste manual · "
						: ""}
					{p.type} ·{" "}
					{p.bonusMultiplied
						? `(${p.raw} + (${p.bonus})) × ${p.multiplier}`
						: `${p.raw} × ${p.multiplier} + (${p.bonus})`}
					{p.defense.vulnerable ? " (vulnerável)" : ""}
					{p.defense.resistant ? " · metade ↓" : ""} − {p.defense.reduction}
					{p.defense.immune ? " · imune" : ""} = {p.value}
				</p>
			))}
			{r.damage > 0 && (
				<p>
					Dano {r.damage} · perda {r.lost} · excedente {r.excess}
				</p>
			)}
			{r.recovered > 0 && <p>Recuperação efetiva {r.recovered}</p>}
			{(r.life.status !== "alive" || r.previous.status !== "alive") && (
				<p>
					{lifeLabel[r.previous.status]} → {lifeLabel[r.life.status]} ·{" "}
					{r.life.failures} falhas
					{r.previous.status === "alive" &&
						r.life.status !== "alive" &&
						" · Queda por " + name(r.life.fellBy)}
					{r.life.status === "dead" && " · Abate por " + name(r.life.killedBy)}
				</p>
			)}
		</div>
	));
}
export function EventDetails({
	event: e,
	scene,
}: {
	event: CombatEvent;
	scene: Scene;
}) {
	const a = e.action;
	return (
		<div className="space-y-3 py-2 text-sm wrap-anywhere">
			{e.referenceText && (
				<p className="whitespace-pre-line">Referência · {e.referenceText}</p>
			)}
			{e.correctedId && (
				<p>
					Retificação de {e.correctedId} · {e.reason}
				</p>
			)}
			{a && (
				<>
					<p>
						{e.author} · {a.name} {a.version} {a.reaction ? "· Reação" : ""} ·{" "}
						{
							{ hit: "Acertou", miss: "Erro", none: "Sem dano", heal: "Cura" }[
								a.outcome
							]
						}
					</p>
					{a.type === "attack" && (
						<p>
							{a.attribute} / {a.skill} · {a.diceCount}d20 [{a.rolls.join(", ")}
							] · Natural {a.natural} + {a.bonus} = {a.natural + a.bonus} ·
							Margem {a.threshold}{" "}
							{a.outcome === "hit" && a.natural >= a.threshold && (
								<strong>Crítico ×{a.multiplier}</strong>
							)}
						</p>
					)}
					{a.parts.map((p, i) => (
						<p key={i}>
							{p.type} · {p.formula || "Manual"} ·{" "}
							{p.dice?.join(" + ") ?? p.total} · bônus {p.bonus}
						</p>
					))}
					{a.targets.map((t) => (
						<span key={t.id} className="mr-3">
							{scene.participants.find((p) => p.id === t.id)?.name} ·{" "}
							{{ full: "Integral", half: "Metade", zero: "Zero" }[t.outcome]}
						</span>
					))}
				</>
			)}
			{e.adjustment && (
				<p>
					{
						{
							set: "Ajuste",
							damage: "Dano avulso",
							heal: "Cura",
							success: "Sucesso",
							failure: "Falha",
						}[e.adjustment.operation]
					}{" "}
					{e.adjustment.value} {e.adjustment.resource}
				</p>
			)}
			{e.effects?.map((f, i) => (
				<p key={i}>
					{e.kind === "advance" ? "Expirou · " : ""}
					{f.definition.name} · {f.definition.description} · rodadas {f.started}
					–{f.expires - 1}
				</p>
			))}
			{e.warnings.map((warning, i) => (
				<p role="status" key={i} className="font-semibold text-(--accent)">
					Aviso · {warning}
				</p>
			))}
			{e.impact?.map((v) => (
				<section key={v.sequence}>
					<p className="font-semibold">Recalculado · registro {v.sequence}</p>
					{v.before && (
						<>
							<p>Antes</p>
							<Results items={v.before} scene={scene} />
							<p>Após a correção</p>
						</>
					)}
					<Results items={v.results} scene={scene} />
				</section>
			))}
			{e.impact && <strong>Estado atual após a correção</strong>}
			<Results items={e.results} scene={scene} />
		</div>
	);
}
type Props = {
	scene: Scene;
	intent: Intent;
	valid: boolean;
	busy: boolean;
	send: Send;
	close: () => void;
};
export function ActionPreview({
	scene,
	intent,
	valid,
	busy,
	send,
	close,
}: Props) {
	const input = command(scene, intent);
	const preview = useQuery({
		queryKey: ["preview", scene.id, input],
		queryFn: ({ signal }) => combatApi.preview(scene.id, input, signal),
		enabled: false,
		retry: false,
		gcTime: 0,
	});
	const data = valid ? preview.data : undefined;
	const first = data?.event.results[0];
	return (
		<section className="space-y-3 border-t-2 border-(--edge) bg-(--canvas)/55 p-4">
			{preview.isError && (
				<p role="alert">
					{preview.error.message} Confira alvos, valores e ações posteriores.
				</p>
			)}
			{data && <EventDetails scene={scene} event={data.event} />}
			<div className="flex flex-wrap items-center gap-2">
				<RpgButton secondary disabled={busy} onClick={close}>
					Cancelar
				</RpgButton>
				<RpgButton
					secondary
					disabled={!valid || busy}
					loading={preview.isFetching}
					onClick={() => void preview.refetch()}
				>
					Conferir prévia
				</RpgButton>
				{data && (
					<RpgButton
						disabled={busy || preview.isFetching || preview.isError}
						onClick={() => send(intent, data.key, close)}
					>
						{intent.kind === "correctEvent"
							? "Confirmar correção"
							: first && data.event.results.length === 1
								? `Aplicar em ${first.name} · ${first.after.current} ${first.resource}`
								: `Aplicar em ${data.event.results.length} alvos`}
					</RpgButton>
				)}
			</div>
		</section>
	);
}
