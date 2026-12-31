import { useState } from "react";
import { PiShieldBold } from "react-icons/pi";
import { useQuery } from "@tanstack/react-query";
import { RpgModal } from "@/components/overlay/RpgModal";
import { RpgNumber } from "@/components/primitives/RpgControls";
import { queries } from "@/shared/api/queries";
import type {
	OrdemData,
	SheetDefense,
} from "@/shared/contracts/character-sheet";

type Props = {
	characterId: string;
	value: OrdemData;
	onChange?: (next: OrdemData) => void;
	readiness?: boolean;
};

function signed(value: number) {
	return value < 0 ? `− ${-value}` : `+ ${value}`;
}

function DefenseSources({
	title,
	entries,
}: {
	title: string;
	entries: SheetDefense["equipment"];
}) {
	if (!entries.length) return null;
	return (
		<section>
			<h4 className="mb-1 font-semibold">{title}</h4>
			<dl className="divide-y divide-(--edge)/40">
				{entries.map(({ name, value }, index) => (
					<div
						key={`${index}-${name}`}
						className="flex justify-between gap-3 py-1.5 text-sm"
					>
						<dt className="wrap-anywhere">{name}</dt>
						<dd className="shrink-0 font-mono">{signed(value)}</dd>
					</div>
				))}
			</dl>
		</section>
	);
}

export function OrdemDefense({
	characterId,
	value,
	onChange,
	readiness = false,
}: Props) {
	const [open, setOpen] = useState(false);
	const defense = useQuery(queries.defense(characterId));
	if (defense.isPending)
		return (
			<span role="status" aria-label="Calculando Defesa">
				…
			</span>
		);
	if (defense.isError)
		return (
			<button
				type="button"
				className="text-xs text-(--danger) underline"
				onClick={() => void defense.refetch()}
			>
				Recalcular Defesa
			</button>
		);
	const { equipment, abilities } = defense.data;
	const agility = value.attributes.agility;
	const items = equipment.reduce((sum, source) => sum + source.value, 0);
	const skills = abilities.reduce(
		(sum, source) => sum + source.value,
		value.defenseAbilities,
	);
	const total = 10 + agility + items + skills + value.defenseConditions;

	return (
		<>
			<button
				type="button"
				aria-haspopup="dialog"
				aria-label={`Defesa ${total}. Ver cálculo e ajustes`}
				onClick={() => setOpen(true)}
				className={
					readiness
						? "flex min-h-9 w-full items-center justify-center gap-1 border border-transparent hover:border-(--edge) focus-visible:outline-2 focus-visible:outline-(--accent)"
						: "flex min-h-10 w-full items-center gap-2 rounded-sm hover:bg-(--panel) focus-visible:outline-2 focus-visible:outline-(--ink)"
				}
			>
				<PiShieldBold
					aria-hidden="true"
					className={readiness ? "size-4 shrink-0" : "size-6 shrink-0"}
				/>
				<span
					aria-live="polite"
					className={
						readiness
							? "font-serif text-2xl font-semibold tabular-nums"
							: "font-mono text-xl font-bold tabular-nums"
					}
				>
					{total}
				</span>
			</button>
			<RpgModal
				open={open}
				title="Defesa"
				width={510}
				onClose={() => setOpen(false)}
			>
				<div className="space-y-5">
					<div className="rounded-xl border border-(--edge) bg-(--panel) p-4">
						<p className="text-sm leading-6">
							10 + Agilidade + equipamentos + habilidades + condições
						</p>
						<p className="mt-2 flex flex-wrap items-center gap-2 font-mono text-base">
							<span>
								10 {signed(agility)} {signed(items)} {signed(skills)}{" "}
								{signed(value.defenseConditions)} =
							</span>
							<strong className="text-xl text-(--accent)">{total}</strong>
						</p>
					</div>
					<DefenseSources title="Equipamentos equipados" entries={equipment} />
					{!equipment.length && (
						<p className="text-sm text-(--muted)">
							Nenhum equipamento está concedendo bônus de Defesa.
						</p>
					)}
					<DefenseSources title="Habilidades automáticas" entries={abilities} />
					<section className="space-y-3 border-t border-(--edge) pt-4">
						<h4 className="font-semibold">Ajustes adicionais</h4>
						<p className="text-sm text-(--muted)">
							Inclua apenas efeitos que ainda não entraram no cálculo. Use
							valores negativos para penalidades.
						</p>
						<div className="grid gap-3 sm:grid-cols-2">
							<RpgNumber
								label="Habilidades"
								value={value.defenseAbilities}
								min={-999}
								max={999}
								disabled={!onChange}
								onChange={(defenseAbilities) =>
									onChange?.({ ...value, defenseAbilities })
								}
							/>
							<RpgNumber
								label="Condições"
								value={value.defenseConditions}
								min={-999}
								max={999}
								disabled={!onChange}
								onChange={(defenseConditions) =>
									onChange?.({ ...value, defenseConditions })
								}
							/>
						</div>
					</section>
				</div>
			</RpgModal>
		</>
	);
}
