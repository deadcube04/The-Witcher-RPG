import { useQuery } from "@tanstack/react-query";
import { queries } from "@/shared/api/queries";
import { RpgButton } from "@/components/primitives/RpgControls";
import { powerTypeLabels } from "@/features/characters/ordem/content/power-options";
import { isGuidedPowerProtected } from "@/features/characters/ordem/content/guided-power-choice";
import type { SupplementPower } from "@/shared/contracts/supplement-power";

function PowerMark({ type }: { type: string }) {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 32 32"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.5"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="size-8"
		>
			{type === "CLASS_POWER" ? (
				<path d="M4 3l7 3 15 15-4 4L7 10 4 3Zm20 1 4-1-1 5-8 8M12 19l-5 5m-3-2 6 6m12-6 6 6M21 27l6-6" />
			) : type === "TRAIL_ABILITY" ? (
				<path d="M16 28V5m-5 5 5-5 5 5M16 23 5 12m0 7v-7h7M16 23l11-11m-7 0h7v7" />
			) : type === "PARANORMAL_POWER" ? (
				<>
					<path d="M3 16s5-7 13-7 13 7 13 7-5 7-13 7S3 16 3 16Z" />
					<circle cx="16" cy="16" r="3" />
					<path d="M16 3v3m-10 0 2 3m18-3-2 3m-8 17v3m-10-3 2-3m18 3-2-3" />
				</>
			) : (
				<path d="m3 11 13-7 13 7-13 7-13-7Zm0 6 13 7 13-7M3 23l13 7 13-7" />
			)}
		</svg>
	);
}

export function PowerCard({
	power,
	currentProgression,
	pending,
	guidedChoiceRequired = false,
	onChoose,
}: {
	power: SupplementPower;
	currentProgression: number;
	pending: boolean;
	guidedChoiceRequired?: boolean;
	onChoose: () => void;
}) {
	const sources = useQuery(queries.supplements);
	const source = sources.data?.find(
		(entry) => entry.id === power.supplementId,
	)?.name;
	const protectedChoice = isGuidedPowerProtected(power);
	const locked =
		power.requiredProgression !== null &&
		currentProgression < power.requiredProgression;
	return (
		<article className="relative isolate flex min-w-0 flex-col border border-(--edge) bg-(--panel) px-3.5 py-3 before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[url('/textures/archive-grain.svg')] before:opacity-40 before:mix-blend-overlay">
			<div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
				<div className="grid size-12 shrink-0 place-items-center border border-(--edge) text-(--accent)">
					<PowerMark type={power.abilityType} />
				</div>
				<div className="min-w-0">
					<p className="font-mono text-[11px] font-semibold uppercase tracking-wide text-(--accent)">
						{powerTypeLabels[power.abilityType] ?? power.abilityType}
						{power.sourcePage > 0
							? " · p. " + power.sourcePage
							: " · Livro base"}
						{source ? ` · ${source}` : ""}
					</p>
					<h4 className="mt-0.5 wrap-anywhere font-serif text-[1.55rem] font-semibold leading-tight">
						{power.name}
					</h4>
					<p className="mt-2 whitespace-pre-wrap wrap-anywhere text-sm leading-6 text-(--ink)">
						{power.effectText}
					</p>
					{power.prerequisiteText && (
						<p className="mt-2 text-sm leading-5">
							<strong>Pré-requisito:</strong> {power.prerequisiteText}
						</p>
					)}
					{power.affinityEffect && (
						<details className="mt-2 text-sm">
							<summary className="min-h-9 cursor-pointer py-1.5 font-semibold text-(--accent) focus-visible:outline-2">
								Efeito com afinidade
							</summary>
							<p className="mt-1 whitespace-pre-wrap wrap-anywhere leading-6">
								{power.affinityEffect}
							</p>
						</details>
					)}
				</div>
			</div>
			<div className="mt-auto pt-3">
				<div className="flex flex-wrap justify-end border-t border-(--edge)/70 pt-2">
					<RpgButton
						secondary
						disabled={pending || power.automatic || protectedChoice || ((locked || guidedChoiceRequired) && !power.selected)}
						onClick={onChoose}
					>
						{power.automatic
							? "Habilidade automática"
							: protectedChoice
								? "Escolhido na evolução"
								: power.selected
									? "Remover da ficha"
									: guidedChoiceRequired
										? "Escolher na evolução assistida"
										: locked
									? `Exige progressão ${power.requiredProgression}`
									: "Adicionar à ficha"}
					</RpgButton>
				</div>
			</div>
		</article>
	);
}
