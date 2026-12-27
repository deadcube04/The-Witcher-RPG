import { RpgButton } from "@/components/primitives/RpgControls";
import { powerTypeLabels } from "@/features/characters/ordem/content/power-options";
import type { SupplementPower } from "@/shared/contracts/supplement-power";

export function PowerCard({
	power,
	currentProgression,
	pending,
	onChoose,
}: {
	power: SupplementPower;
	currentProgression: number;
	pending: boolean;
	onChoose: () => void;
}) {
	const locked =
		power.requiredProgression !== null &&
		currentProgression < power.requiredProgression;
	return (
		<article className="flex min-w-0 flex-col rounded-2xl border border-(--edge)/55 bg-(--panel) p-5">
			<p className="font-mono text-[10px] uppercase tracking-wider text-(--accent)">
				{powerTypeLabels[power.abilityType] ?? power.abilityType} · p.{" "}
				{power.sourcePage}
			</p>
			<h4 className="mt-2 break-words font-serif text-xl">{power.name}</h4>
			<p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-(--muted)">
				{power.effectText}
			</p>
			{power.prerequisiteText && (
				<p className="mt-3 text-xs leading-5">
					Pré-requisito: {power.prerequisiteText}
				</p>
			)}
			{power.affinityEffect && (
				<details className="mt-3 text-xs">
					<summary className="cursor-pointer text-(--accent)">
						Efeito com afinidade
					</summary>
					<p className="mt-2 leading-5">{power.affinityEffect}</p>
				</details>
			)}
			<div className="mt-auto pt-5">
				<RpgButton
					secondary
					disabled={pending || (locked && !power.selected)}
					onClick={onChoose}
				>
					{power.selected
						? "Remover da ficha"
						: locked
							? `Exige progressão ${power.requiredProgression}`
							: "Adicionar à ficha"}
				</RpgButton>
			</div>
		</article>
	);
}
