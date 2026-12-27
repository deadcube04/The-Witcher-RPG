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
	onChange,
}: {
	characterId: string;
	value: OrdemData;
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
	const stats = [
		...(split ? [["Nível", String(level)] as const] : []),
		...agentStats(value, options.data),
		["Deslocamento", "9m / 6q"],
		["Defesa", ""],
		["Resistências", ""],
	] as const;

	return (
		<section aria-label="Resumo da ficha" className="min-w-0">
			<dl className="grid grid-cols-2 gap-2 @min-[38rem]:grid-cols-3">
				{stats.map(([label, text]) => (
					<div
						key={label}
						className="min-w-0 border border-(--edge) bg-(--surface)"
					>
						<dt className="bg-(--ink) px-2 py-1 font-serif text-xs font-bold text-(--surface) uppercase">
							{label}
						</dt>
						<dd className="flex min-h-10 min-w-0 items-center px-2 py-1 text-sm font-semibold wrap-anywhere">
							{label === "Nível" && onChange ? (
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
							) : label === "NEX" && onChange ? (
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
									characterId={characterId}
									value={value}
									onChange={onChange}
								/>
							) : label === "Resistências" ? (
								<OrdemResistances value={value} onChange={onChange} />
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
