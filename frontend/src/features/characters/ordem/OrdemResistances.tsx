import { useState } from "react";
import { RpgModal } from "@/components/overlay/RpgModal";
import { RpgNumber } from "@/components/primitives/RpgControls";
import type { OrdemData } from "@/shared/contracts/character-sheet";
import {
	emptyResistances,
	resistanceTypes,
} from "@/shared/contracts/resistances";

export function OrdemResistances({
	value,
	readiness = false,
	onChange,
}: {
	value: OrdemData;
	readiness?: boolean;
	onChange?: (value: OrdemData) => void;
}) {
	const [open, setOpen] = useState(false);
	const resistances = value.resistances ?? emptyResistances;
	const active = resistanceTypes.filter(({ key }) => resistances[key] > 0);
	return (
		<>
			<button
				type="button"
				aria-haspopup="dialog"
				onClick={() => setOpen(true)}
				className={
					readiness
						? "min-h-9 w-full border border-transparent text-center font-sans text-sm hover:border-(--edge) focus-visible:outline-2 focus-visible:outline-(--accent)"
						: "min-h-11 w-full rounded-sm text-left hover:bg-(--panel) focus-visible:outline-2 focus-visible:outline-(--ink)"
				}
				aria-label="Ver resistências a dano"
			>
				{active.length
					? `${active.length} ${active.length === 1 ? "resistência" : "resistências"}`
					: readiness
						? "Ver"
						: "Ver resistências"}
			</button>
			<RpgModal
				open={open}
				title="Resistências a dano"
				width={600}
				onClose={() => setOpen(false)}
			>
				<div className="space-y-5">
					<p className="text-sm leading-6 text-(--muted)">
						Informe quantos pontos de dano são reduzidos por tipo. Use 0 quando
						não houver resistência. Os valores são salvos automaticamente.
					</p>
					{!onChange && (
						<p className="text-sm text-(--muted)">Somente leitura.</p>
					)}
					<div className="grid gap-4 sm:grid-cols-2">
						{resistanceTypes.map(({ key, label }) => (
							<RpgNumber
								key={key}
								label={label}
								value={resistances[key]}
								min={0}
								max={999}
								disabled={!onChange}
								onChange={(amount) =>
									onChange?.({
										...value,
										resistances: { ...resistances, [key]: amount },
									})
								}
							/>
						))}
					</div>
				</div>
			</RpgModal>
		</>
	);
}
