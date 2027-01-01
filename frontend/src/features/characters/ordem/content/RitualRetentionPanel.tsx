import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { RpgButton } from "@/components/primitives/RpgControls";
import { characterApi } from "@/shared/api/domains";
import { queries, keys } from "@/shared/api/queries";

type Command = Parameters<typeof characterApi.changeRetention>[2];

export function RitualRetentionPanel({ characterId }: { characterId: string }) {
	const reference = useQuery(queries.supplementReference(characterId));
	const sheet = useQuery(queries.character(characterId));
	const rituals = useQuery(queries.rituals(characterId));
	const sources = useQuery(queries.supplements);
	const powers = useQuery(queries.powers(characterId));
	const combatRetention = powers.data?.some(
		(p) => p.name === "Reter Ritual de Combate" && p.selected,
	);
	const queryClient = useQueryClient();
	const [entryId, setEntryId] = useState("");
	const [cost, setCost] = useState(1);
	const [prepared, setPrepared] = useState(false);
	const cmd = useMutation({
		mutationFn: (retention: Command) => {
			if (!sheet.data) throw new Error("Ficha indisponível.");
			return characterApi.changeRetention(
				characterId,
				sheet.data.revision,
				retention,
			);
		},
		onSuccess: async (updated) => {
			queryClient.setQueryData(keys.character(characterId), updated);
			await queryClient.invalidateQueries({
				queryKey: queries.supplementReference(characterId).queryKey,
			});
			setPrepared(false);
		},
	});
	const enabled = reference.data?.rules.some(
		(r) => r.slug === "as01-ref-reter-ritual" && !r.referenceOnly,
	);
	const retained = reference.data?.retainedRituals ?? [];
	const sah = sources.data?.some(
		(s) =>
			s.slug === "sobrevivendo-ao-horror" &&
			(reference.data?.supplementIds ?? []).includes(s.id),
	);
	if (!enabled && !retained.length) return null;
	const resources =
		sheet.data?.systemData.kind === "ordem-paranormal"
			? sheet.data.systemData.resources
			: undefined;
	const eligible =
		rituals.data?.filter((r) =>
			r.definition.durationText?.toLowerCase().includes("cena"),
		) ?? [];
	const field =
		"min-h-10 w-full border border-(--edge) bg-(--canvas) p-2 text-(--ink)";
	return (
		<details className="my-2 border border-(--edge) bg-(--surface)">
			<summary className="cursor-pointer px-3 py-2 font-serif text-lg font-semibold">
				Rituais retidos ({retained.length})
			</summary>
			<div className="max-h-[45vh] space-y-2 overflow-y-auto border-t border-(--edge) p-3">
				<p className="text-sm">
					Reter um ritual de cena reduz PE atuais e máximos pelo custo e gasta 1
					SAN. Liberação comum devolve apenas o máximo; o teste de Ocultismo
					bem-sucedido devolve ambos. Aplique os efeitos narrativos à mesa.
				</p>
				{enabled && resources?.determination && (
					<p className="text-sm text-(--muted)">
						A regra usa SAN. A conversão para PD requer adaptação do mestre;
						retenção automática indisponível nesse modo.
					</p>
				)}
				{enabled && resources && !resources.determination && (
					<div className="space-y-2">
						<label className="block text-sm">
							Ritual conhecido de duração cena
							<select
								className={field}
								value={entryId}
								onChange={(e) => setEntryId(e.target.value)}
							>
								<option value="">Escolher</option>
								{eligible.map((r) => (
									<option key={r.entry.id} value={r.entry.id}>
										{r.definition.name}
									</option>
								))}
							</select>
						</label>
						<label className="block text-sm">
							PE efetivamente gastos na conjuração
							<input
								type="number"
								className={field}
								min={1}
								max={resources.effort.current}
								value={cost}
								onChange={(e) => setCost(Number(e.target.value))}
							/>
						</label>
						{sah && (
							<label className="flex gap-2 text-sm">
								<input
									type="checkbox"
									checked={prepared}
									onChange={(e) => setPrepared(e.target.checked)}
								/>{" "}
								Preparado: confirmo que uso conjuração complexa e tenho a marca
								ritualística exigida.
							</label>
						)}
						<RpgButton
							disabled={
								cmd.isPending ||
								!entryId ||
								cost < 1 ||
								cost > resources.effort.current ||
								resources.sanity.current < 1
							}
							onClick={() =>
								cmd.mutate({
									action: "retain",
									ritualEntryId: entryId,
									cost,
									prepared,
								})
							}
						>
							Registrar retenção (−{cost} PE, −1 SAN)
						</RpgButton>
					</div>
				)}
				{cmd.error && (
					<p role="alert" className="text-sm">
						{cmd.error.message}
					</p>
				)}
				{retained.map((item) => (
					<article
						key={item.id}
						className="space-y-2 border border-(--edge) p-2"
					>
						<h4 className="font-semibold">
							{item.ritualName} · {item.effort} PE
						</h4>
						<p className="text-xs text-(--muted)">
							{item.prepared
								? "Preparado, ainda sem efeito"
								: "Retido, em efeito"}{" "}
							· DT Ocultismo {20 + item.effort}
						</p>
						<div className="flex flex-wrap gap-2">
							{item.prepared && (
								<RpgButton
									disabled={cmd.isPending}
									secondary
									onClick={() =>
										cmd.mutate({ action: "activate", retentionId: item.id })
									}
								>
									Ativar efeito
								</RpgButton>
							)}
							<RpgButton
								disabled={cmd.isPending}
								secondary
								onClick={() =>
									cmd.mutate({ action: "release", retentionId: item.id })
								}
							>
								Liberar máximo
							</RpgButton>
							<RpgButton
								disabled={cmd.isPending}
								secondary
								onClick={() =>
									cmd.mutate({
										action: "release-success",
										retentionId: item.id,
									})
								}
							>
								Teste passou: recuperar PE
							</RpgButton>
							{combatRetention && !item.prepared && (
								<>
									<RpgButton
										secondary
										disabled={cmd.isPending}
										onClick={() =>
											cmd.mutate({
												action: "convert-scene",
												retentionId: item.id,
											})
										}
									>
										Converter em cena: saiu da linha de efeito
									</RpgButton>
									<RpgButton
										secondary
										disabled={cmd.isPending}
										onClick={() =>
											cmd.mutate({
												action: "convert-scene-focus",
												retentionId: item.id,
											})
										}
									>
										Converter em cena: perdeu foco (1 PE)
									</RpgButton>
								</>
							)}
						</div>
					</article>
				))}
				{retained.length > 0 && (
					<RpgButton
						secondary
						disabled={cmd.isPending}
						onClick={() => cmd.mutate({ action: "release-all" })}
					>
						Perdeu o foco: liberar todos
					</RpgButton>
				)}
			</div>
		</details>
	);
}
