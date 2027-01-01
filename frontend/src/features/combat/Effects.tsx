import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
	RpgButton,
	RpgNumber,
	RpgSelect,
	RpgCheckbox,
} from "@/components/primitives/RpgControls";
import { combatApi } from "@/shared/api/combat";
import type { Scene, Unit } from "@/shared/contracts/combat";
import type { Send } from "@/features/combat/useCombatCommand";
type Props = { scene: Scene; p: Unit; send: Send; busy: boolean };
export function Effects({ scene, p, send, busy }: Props) {
	const list = useQuery({
		queryKey: ["combat", "effects", scene.id],
		queryFn: ({ signal }) => combatApi.effects(scene.id, signal),
	});
	const [id, set] = useState("");
	const [duration, change] = useState(2);
	const [positive, mark] = useState(false);
	return (
		<div className="space-y-3 border-t-2 border-(--edge) bg-(--canvas)/50 px-5 py-2">
			{p.status === "dying" && (
				<section className="space-y-2 border-y border-(--danger) py-3">
					<h3 className="font-bold">
						Morrendo · {p.failures} de 3 falhas{" "}
						<span aria-hidden="true">
							{"●".repeat(p.failures)}
							{"○".repeat(3 - p.failures)}
						</span>
					</h3>
					<div className="flex gap-2">
						{(["success", "failure"] as const).map((operation) => (
							<RpgButton
								key={operation}
								disabled={busy}
								danger={operation === "failure"}
								onClick={() =>
									send({
										kind: "deathResult",
										payload: {
											id: p.id,
											resource: "PV",
											value: null,
											operation,
										},
									})
								}
							>
								{operation === "success" ? "Sucesso" : "Falha"}
							</RpgButton>
						))}
					</div>
				</section>
			)}
			<details>
				<summary className="cursor-pointer py-3 font-serif text-xl font-semibold hover:text-(--accent)">
					Efeitos e duração ({p.effects.length})
				</summary>
				<div className="space-y-3">
					{list.isError ? (
						<RpgButton secondary onClick={() => void list.refetch()}>
							Recarregar efeitos
						</RpgButton>
					) : list.isPending ? (
						<p>Carregando…</p>
					) : (
						<>
							<RpgSelect
								label="Condição"
								value={id}
								onChange={set}
								options={[
									{ value: "", label: "Escolha um efeito" },
									...list.data.map((d) => ({ value: d.id, label: d.name })),
								]}
							/>
							<p>{list.data.find((d) => d.id === id)?.description}</p>
							<RpgCheckbox
								label="Efeito positivo"
								checked={positive}
								onChange={mark}
							/>
						</>
					)}
					<RpgNumber
						label="Rodadas a partir de agora"
						min={1}
						value={duration}
						onChange={change}
					/>
					<RpgButton
						disabled={busy || !id}
						onClick={() =>
							send({
								kind: "applyEffect",
								payload: { id: p.id, effectId: id, duration, positive },
							})
						}
					>
						Aplicar efeito
					</RpgButton>
					{p.effects.map((f) => (
						<div key={f.id} className="space-y-1">
							<p>
								{f.definition.nature === "positive" ? "+" : "−"}{" "}
								{f.definition.name} · {f.expires - scene.round} rod. ·{" "}
								{f.definition.description}
							</p>
							<div className="flex flex-wrap gap-2">
								<RpgButton
									secondary
									disabled={busy}
									onClick={() =>
										send({
											kind: "changeEffect",
											payload: { id: p.id, effectId: f.id, duration },
										})
									}
								>
									Alterar para {duration} rod.
								</RpgButton>
								<RpgButton
									secondary
									disabled={busy}
									onClick={() =>
										send({
											kind: "removeEffect",
											payload: { id: p.id, effectId: f.id },
										})
									}
								>
									Retirar
								</RpgButton>
							</div>
						</div>
					))}
				</div>
			</details>
		</div>
	);
}
