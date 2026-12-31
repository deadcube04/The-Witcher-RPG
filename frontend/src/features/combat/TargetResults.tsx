import {
	RpgSelect,
	RpgNumber,
	RpgCheckbox,
} from "@/components/primitives/RpgControls";
import type { useTargets } from "@/features/combat/useTargets";
import {
	sameDefense,
	type Defense,
	type Part,
	type Target,
} from "@/features/combat/draft";
export function TargetResults({
	rows,
	parts,
	change,
}: {
	rows: ReturnType<typeof useTargets>;
	parts: Part[];
	change: (v: Target) => void;
}) {
	return (
		<div className="space-y-4">
			{rows.map(({ unit, target: t, suggestions, info }) => (
				<fieldset
					key={t.id}
					className="space-y-3 border border-(--edge) px-3 py-3"
				>
					<legend className="px-2 font-serif text-lg font-semibold">
						{unit.name} · {unit.resources.PV.current} PV
					</legend>
					<RpgSelect
						label="Resultado individual"
						value={t.outcome}
						options={[
							{ value: "full", label: "Integral" },
							{ value: "half", label: "Metade" },
							{ value: "zero", label: "Zero" },
						]}
						onChange={(v) =>
							change({
								...t,
								outcome: v === "half" || v === "zero" ? v : "full",
							})
						}
					/>
					{unit.kind === "threat" && (
						<p className="text-sm">
							Defesas da ficha ·{" "}
							{info?.defenseTraits.map((d) => d.name).join(" · ") ||
								"Não informado"}
						</p>
					)}
					{t.defenses.map((d, i) => {
						const patch = (v: Partial<Defense>) =>
							change({
								...t,
								defenses: t.defenses.map((item, index) =>
									index === i ? { ...d, ...v } : item,
								),
							});
						return (
							<div className="grid grid-cols-2 gap-2 py-2" key={i}>
								<strong className="col-span-full">
									{parts[i].type} ·{" "}
									{sameDefense(suggestions[i], d)
										? "Sugestão"
										: "Ajuste manual"}
								</strong>
								<RpgCheckbox
									label="Vulnerável"
									checked={d.vulnerable}
									onChange={(vulnerable) => patch({ vulnerable })}
								/>
								<RpgCheckbox
									label="Resistente"
									checked={d.resistant}
									onChange={(resistant) => patch({ resistant })}
								/>
								<RpgCheckbox
									label="Imune"
									checked={d.immune}
									onChange={(immune) => patch({ immune })}
								/>
								<RpgNumber
									label="Redução fixa"
									min={0}
									value={d.reduction}
									onChange={(reduction) => patch({ reduction })}
								/>
							</div>
						);
					})}
				</fieldset>
			))}
		</div>
	);
}
