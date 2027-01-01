import { useState } from "react";
import { useMutation, useQueries, useQueryClient } from "@tanstack/react-query";
import { RpgButton, RpgCheckbox } from "@/components/primitives/RpgControls";
import { RpgModal } from "@/components/overlay/RpgModal";
import { type Summary } from "@/shared/api/access";
import type { Campaign } from "@/shared/contracts/campaign";
import { sheetRef } from "@/shared/api/sheet-path";
import { queries, keys } from "@/shared/api/queries";
import {
	levelUpApi,
	levelUpKey,
	type AdvanceKind,
} from "@/shared/api/level-up";
import {
	campaignPanel,
	campaignSectionLabel,
} from "@/features/campaigns/campaign-visuals";

export function CampaignLevelUpPanel({
	campaign,
	items,
}: {
	campaign: Campaign;
	items: Summary[];
}) {
	const players = items.filter((item) => !item.npc);
	const refs = players.map((p) => sheetRef(p.id, campaign.id));
	const sheets = useQueries({
		queries: refs.map((ref) => queries.character(ref)),
	});
	const [chosen, setChosen] = useState<string[]>([]);
	const [action, setAction] = useState<AdvanceKind>();
	const [report, setReport] = useState<string[]>([]);
	const client = useQueryClient();
	const options = players.map((p, i) => ({
		player: p,
		ref: refs[i],
		sheet: sheets[i].data,
	}));
	const eligible = (kind: AdvanceKind) =>
		options.filter((row) => {
			const d = row.sheet?.systemData;
			if (!row.sheet?.assistedLevelUp || d?.kind !== "ordem-paranormal")
				return false;
			return kind === "level"
				? d.progressionMode === "level-nex" && (d.level ?? 20) < 20
				: (d.progressionMode === "nex" || d.progressionMode === "level-nex") &&
						d.nex < 99;
		});
	const targets = action
		? eligible(action).filter((row) => chosen.includes(row.player.id))
		: [];
	const mutation = useMutation({
		mutationFn: async ({ kind, ids }: { kind: AdvanceKind; ids: string[] }) => {
			const rows = eligible(kind).filter((row) => ids.includes(row.player.id));
			const results = await Promise.allSettled(
				rows.map((row) =>
					row.sheet
						? levelUpApi.advance(row.ref, kind, row.sheet.revision)
						: Promise.reject(new Error("Ficha indisponível.")),
				),
			);
			setReport(
				results.map(
					(result, i) =>
						rows[i].player.name +
						": " +
						(result.status === "fulfilled"
							? "evolução registrada"
							: result.reason instanceof Error
								? result.reason.message
								: "não foi possível avançar"),
				),
			);
			for (const row of rows) {
				await client.invalidateQueries({ queryKey: keys.character(row.ref) });
				await client.invalidateQueries({ queryKey: levelUpKey(row.ref) });
			}
			await client.invalidateQueries({ queryKey: keys.characters });
			await client.invalidateQueries({
				queryKey: ["campaigns", campaign.id, "roster"],
			});
		},
		onSettled: () => setAction(undefined),
	});
	if (!campaign.settings.assistedLevelUp) return null;
	return (
		<section className={"space-y-3 " + campaignPanel}>
			<div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--edge) pb-2">
				<h2 className={campaignSectionLabel}>Level-up assistido</h2>
				<span className="font-mono text-xs text-(--accent)">
					Controle do mestre
				</span>
			</div>
			<p className="text-sm text-(--muted)">
				Selecione os agentes e confirme um avanço. As escolhas pendentes
				acumulam na ficha; nenhum recurso será concedido duas vezes pelo mesmo
				pedido.
			</p>
			<RpgCheckbox
				label="Selecionar todos"
				checked={
					players.length > 0 && players.every((p) => chosen.includes(p.id))
				}
				onChange={() =>
					setChosen(
						players.every((p) => chosen.includes(p.id))
							? []
							: players.map((p) => p.id),
					)
				}
			/>
			<ul className="divide-y divide-(--edge)">
				{options.map(({ player, sheet }) => {
					const d = sheet?.systemData;
					return (
						<li
							key={player.id}
							className="flex items-center justify-between gap-3 py-2"
						>
							<RpgCheckbox
								label={player.name}
								checked={chosen.includes(player.id)}
								disabled={
									!sheet ||
									d?.kind !== "ordem-paranormal" ||
									!["nex", "level-nex"].includes(d.progressionMode)
								}
								onChange={() =>
									setChosen((prior) =>
										prior.includes(player.id)
											? prior.filter((id) => id !== player.id)
											: [...prior, player.id],
									)
								}
							/>
							<span className="font-mono text-xs">
								{d?.kind === "ordem-paranormal"
									? (d.progressionMode === "level-nex"
											? "Nível " + d.level + " · "
											: "") +
										"NEX " +
										d.nex +
										"%"
									: "Carregando..."}
							</span>
						</li>
					);
				})}
			</ul>
			<div className="flex flex-wrap gap-2">
				<RpgButton
					disabled={
						mutation.isPending ||
						!eligible("nex").some((r) => chosen.includes(r.player.id))
					}
					onClick={() => setAction("nex")}
				>
					Subir NEX
				</RpgButton>
				{campaign.settings.assistedLevelUp.initialLevel != null && (
					<RpgButton
						disabled={
							mutation.isPending ||
							!eligible("level").some((r) => chosen.includes(r.player.id))
						}
						onClick={() => setAction("level")}
					>
						Subir nível
					</RpgButton>
				)}
			</div>
			{report.length > 0 && (
				<ul role="status" className="text-sm">
					{report.map((line, i) => (
						<li key={i}>{line}</li>
					))}
				</ul>
			)}
			<RpgModal
				open={!!action}
				title="Confirmar evolução"
				pending={mutation.isPending}
				onClose={() => setAction(undefined)}
				footer={
					<div className="flex justify-end gap-2">
						<RpgButton
							secondary
							disabled={mutation.isPending}
							onClick={() => setAction(undefined)}
						>
							Cancelar
						</RpgButton>
						<RpgButton
							loading={mutation.isPending}
							disabled={!targets.length}
							onClick={() =>
								action &&
								mutation.mutate({
									kind: action,
									ids: targets.map((r) => r.player.id),
								})
							}
						>
							Confirmar
						</RpgButton>
					</div>
				}
			>
				<p>
					Subir {action === "level" ? "um nível" : "um patamar de NEX"} dos
					seguintes agentes:
				</p>
				<ul className="list-disc pl-5 mt-2">
					{targets.map((r) => (
						<li key={r.player.id}>
							{r.player.name}
							{r.sheet?.systemData.kind === "ordem-paranormal"
								? " · " +
									(action === "level"
										? "Nível " +
											r.sheet.systemData.level +
											" → " +
											((r.sheet.systemData.level ?? 1) + 1)
										: "NEX " +
											r.sheet.systemData.nex +
											"% → " +
											Math.min(
												99,
												(Math.floor(r.sheet.systemData.nex / 5) + 1) * 5,
											) +
											"%")
								: ""}
						</li>
					))}
				</ul>
			</RpgModal>
		</section>
	);
}
