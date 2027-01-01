import { OrdemResistances } from "@/features/characters/ordem/OrdemResistances";
import { OrdemDefense } from "@/features/characters/ordem/OrdemDefense";
import { agentStats } from "@/features/characters/ordem/fields";
import { useQuery } from "@tanstack/react-query";
import { RpgInlineSelect } from "@/components/primitives/RpgControls";
import type { OrdemData } from "@/shared/contracts/character-sheet";
import { queries } from "@/shared/api/queries";

const levelOptions = Array.from({ length: 20 }, (_, index) => {
	const level = String(index + 1);
	return { value: level, label: level };
});

export function OrdemHeaderStats({
	characterId,
	value,
	readiness = false,
	progressionLocked = false,
	onChange,
}: {
	characterId: string;
	value: OrdemData;
	readiness?: boolean;
	progressionLocked?: boolean;
	onChange?: (value: OrdemData) => void;
}) {
	const options = useQuery(queries.characterOptions);
	const reference = useQuery({
		...queries.supplementReference(characterId),
		enabled: value.progressionMode === "nex",
	});
	// Existing sheets may predate activation of the optional rule.
	const split =
		value.progressionMode === "level-nex" ||
		(value.progressionMode === "nex" &&
			reference.data?.rules.some(
				(rule) => rule.slug === "nex-experiencia-p100-separando-nivel-e-nex",
			));
	const level = value.level ?? Math.max(1, Math.ceil(value.nex / 5));
	const progression: OrdemData = split
		? { ...value, progressionMode: "level-nex", level }
		: value;
	const nexOptions = (
		progression.progressionMode === "nex"
			? (options.data?.nex ?? [])
			: [{ value: 0 }, ...(options.data?.nex ?? [])]
	).map((entry) => ({
		value: String(entry.value),
		label: `${entry.value}%`,
	}));
	const agent = agentStats(value, options.data);
	const levelStat = split ? ([["Nível", String(level)]] as const) : [];
	const trailStat = value.trailId
		? ([
				[
					"Trilha",
					options.data?.trails.find((entry) => entry.id === value.trailId)
						?.name ?? "—",
				],
			] as const)
		: [];
	const stats = readiness
		? ([
				agent[1],
				agent[2],
				...trailStat,
				...levelStat,
				agent[0],
				["Defesa", ""],
				["Deslocamento", "9m / 6q"],
				["Resistências", ""],
			] as const)
		: ([
				...levelStat,
				...agent,
				...trailStat,
				["Deslocamento", "9m / 6q"],
				["Defesa", ""],
				["Resistências", ""],
			] as const);

	return (
		<section aria-label="Resumo da ficha" className="min-w-0">
			<dl
				className={
					readiness
						? "grid grid-cols-2 divide-x divide-(--edge)/60 @min-[26rem]:grid-cols-4 @min-[40rem]:flex @min-[40rem]:flex-wrap"
						: "grid grid-cols-2 gap-2 @min-[38rem]:grid-cols-3"
				}
			>
				{stats.map(([label, text]) => (
					<div
						key={label}
						className={
							readiness
								? `min-w-0 flex-1 border-b border-(--edge)/45 px-1.5 py-1 text-center @min-[40rem]:border-b-0 ${label === "Classe" || label === "Origem" || label === "Trilha" ? "basis-[6.5rem] @min-[40rem]:min-w-[6.5rem]" : "basis-[4.25rem]"}`
								: "min-w-0 border border-(--edge) bg-(--surface)"
						}
					>
						<dt
							className={
								readiness
									? "font-serif text-xs font-semibold text-(--muted)"
									: "bg-(--ink) px-2 py-1 font-serif text-xs font-bold text-(--surface) uppercase"
							}
						>
							{label}
						</dt>
						<dd
							className={
								readiness
									? `flex min-h-9 min-w-0 items-center justify-center font-serif font-semibold leading-tight wrap-anywhere [&_.ant-select-selection-item]:font-serif! [&_.ant-select-selection-item]:text-lg! [&_.ant-select-selector]:rounded-none! [&_.ant-select]:min-h-9! ${label === "Classe" || label === "Origem" || label === "Trilha" ? "text-base" : "text-lg"}`
									: "flex min-h-10 min-w-0 items-center px-2 py-1 text-sm font-semibold wrap-anywhere"
							}
						>
							{label === "Nível" && onChange && !progressionLocked ? (
								<RpgInlineSelect
									paper
									label="Nível"
									value={text}
									options={levelOptions}
									onChange={(next) => {
										if (levelOptions.some((option) => option.value === next))
											onChange({ ...progression, level: Number(next) });
									}}
								/>
							) : label === "NEX" && onChange && !progressionLocked ? (
								<RpgInlineSelect
									paper
									label="NEX"
									value={String(value.nex)}
									onChange={(next) => {
										const nex = Number(next);
										if (nexOptions.some((option) => option.value === next))
											onChange({ ...progression, nex });
									}}
									options={nexOptions}
								/>
							) : label === "Defesa" ? (
								<OrdemDefense
									readiness={readiness}
									characterId={characterId}
									value={value}
									onChange={onChange}
								/>
							) : label === "Resistências" ? (
								<OrdemResistances
									value={value}
									onChange={onChange}
									readiness={readiness}
								/>
							) : progressionLocked &&
								(label === "NEX" || label === "Nível") ? (
								<span title="Progressão controlada pelo mestre">{text}</span>
							) : (
								text
							)}
						</dd>
					</div>
				))}
			</dl>
		</section>
	);
}
