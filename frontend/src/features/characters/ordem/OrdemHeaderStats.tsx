import { OrdemResistances } from "@/features/characters/ordem/OrdemResistances";
import { OrdemDefense } from "@/features/characters/ordem/OrdemDefense";
import { agentStats } from "@/features/characters/ordem/fields";
import { useQuery } from "@tanstack/react-query";
import { RpgInlineSelect } from "@/components/primitives/RpgControls";
import type { OrdemData } from "@/shared/contracts/character-sheet";
import { queries } from "@/shared/api/queries";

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
	const nexOptions = (
		value.progressionMode === "nex"
			? (options.data?.nex ?? [])
			: [{ value: 0 }, ...(options.data?.nex ?? [])]
	).map((entry) => ({
		value: String(entry.value),
		label: `${entry.value}%`,
	}));
	const stats = [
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
							{label === "NEX" && onChange ? (
								<RpgInlineSelect
									paper
									label="NEX"
									value={String(value.nex)}
									onChange={(next) => {
										const nex = Number(next);
										if (nexOptions.some((option) => option.value === next))
											onChange({ ...value, nex });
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
