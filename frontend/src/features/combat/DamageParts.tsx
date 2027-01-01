import {
	RpgInput,
	RpgNumber,
	RpgButton,
	RpgCheckbox,
} from "@/components/primitives/RpgControls";
import {
	damagePart,
	type DicePart,
	toDraft,
	numbers,
} from "@/features/combat/draft";
export function DamageParts({
	parts,
	set,
}: {
	parts: DicePart[];
	set: (parts: DicePart[]) => void;
}) {
	return (
		<div className="space-y-3">
			{parts.map((p, i) => {
				const change = (patch: Partial<DicePart>) =>
					set(
						parts.map((other, n) => (i === n ? { ...other, ...patch } : other)),
					);
				return (
					<fieldset
						key={i}
						className="grid grid-cols-1 gap-3 border border-(--edge) px-3 py-3 @min-[25rem]:grid-cols-2"
					>
						<legend className="px-2 font-serif text-lg font-semibold">
							Parcela {i + 1}
						</legend>
						<RpgInput
							label="Tipo"
							value={p.type}
							onChange={(type) => change({ type })}
						/>
						<RpgInput
							label="Fórmula de referência"
							value={p.formula}
							onChange={(formula) => change({ formula })}
							hint={!p.formula ? "Entrada manual" : undefined}
						/>
						{p.dice !== null ? (
							<RpgInput
								label="Dados separados por vírgula"
								value={p.input}
								onChange={(input) => change({ input, dice: numbers(input) })}
							/>
						) : (
							<RpgNumber
								label="Total dos dados"
								min={0}
								value={p.total ?? 0}
								onChange={(total) => change({ total })}
							/>
						)}
						<RpgNumber
							label="Bônus fixo"
							value={p.bonus}
							onChange={(bonus) => change({ bonus })}
						/>
						<RpgCheckbox
							label="Dados individuais"
							checked={p.dice !== null}
							onChange={(on) =>
								change(
									on
										? { dice: numbers(p.input), total: null }
										: { dice: null, total: 0 },
								)
							}
						/>
						<RpgButton
							secondary
							onClick={() => set(parts.filter((_, n) => n !== i))}
						>
							Remover parcela
						</RpgButton>
					</fieldset>
				);
			})}
			<RpgButton
				secondary
				onClick={() => set([...parts, toDraft(damagePart())])}
			>
				+ Tipo de dano ou cura
			</RpgButton>
		</div>
	);
}
