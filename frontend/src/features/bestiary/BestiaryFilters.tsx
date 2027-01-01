import {
	RpgSelect,
	type SelectOption,
} from "@/components/primitives/RpgControls";
import {
	RpgSearchInput,
	RpgSearchRangeInput,
} from "@/components/primitives/RpgSearchInput";
import type {
	BestiaryOptions,
	BestiaryFilters as FilterValues,
} from "@/shared/contracts/bestiary";

type Props = {
	filters: FilterValues;
	options: BestiaryOptions;
	onChange: (patch: Partial<FilterValues>) => void;
};

function selectOptions(items: BestiaryOptions["elements"]): SelectOption[] {
	return [
		{ value: "", label: "Todos" },
		...items.map(({ id, name }) => ({ value: id, label: name })),
	];
}

function selectedName(
	items: BestiaryOptions["elements"],
	id: string | undefined,
): string | null {
	return items.find((item) => item.id === id)?.name ?? null;
}

export function BestiaryFilters({ filters, options, onChange }: Props) {
	const elementName = selectedName(options.elements, filters.elementId);
	const sourceName = selectedName(options.sources ?? [], filters.sourceId);
	const typeName = selectedName(options.types, filters.beingTypeId);
	const sizeName = selectedName(options.sizes, filters.sizeId);
	const labels = [
		elementName && `Elemento: ${elementName}`,
		sourceName && `Fonte: ${sourceName}`,
		typeName && `Tipo: ${typeName}`,
		sizeName && `Porte: ${sizeName}`,
		filters.vdMin && `VD a partir de ${filters.vdMin}`,
		filters.vdMax && `VD até ${filters.vdMax}`,
		filters.sort &&
			filters.sort !== "name" &&
			`Ordem: ${filters.sort === "relevance" ? "relevância" : filters.sort === "vd-asc" ? "VD crescente" : "VD decrescente"}`,
	].filter((label): label is string => Boolean(label));
	return (
		<section
			aria-label="Pesquisar e filtrar ameaças"
			className="mb-2 border-b border-(--edge) px-1 py-2"
		>
			<div className="grid items-end gap-3 @min-[75rem]:grid-cols-[minmax(13rem,1.35fr)_minmax(0,5fr)]">
				<div className="min-w-0">
					<RpgSearchInput
						label="Buscar ameaça pelo nome"
						appearance="paper"
						archiveSearch
						value={filters.q ?? ""}
						onChange={(q) => onChange({ q })}
					/>
				</div>
				<div className="grid min-w-0 grid-cols-2 gap-3 @min-[40rem]:grid-cols-3 @min-[75rem]:grid-cols-4">
					<RpgSelect
						label="Fonte"
						value={filters.sourceId ?? ""}
						onChange={(sourceId) => onChange({ sourceId })}
						options={selectOptions(options.sources ?? [])}
					/>
					<RpgSelect
						label="Elemento"
						value={filters.elementId ?? ""}
						onChange={(elementId) => onChange({ elementId })}
						options={selectOptions(options.elements)}
					/>
					<RpgSelect
						label="Tipo de ser"
						value={filters.beingTypeId ?? ""}
						onChange={(beingTypeId) => onChange({ beingTypeId })}
						options={selectOptions(options.types)}
					/>
					<RpgSelect
						label="Porte"
						value={filters.sizeId ?? ""}
						onChange={(sizeId) => onChange({ sizeId })}
						options={selectOptions(options.sizes)}
					/>
					<RpgSelect
						label="Ordenar registros"
						value={filters.sort ?? "name"}
						onChange={(sort) =>
							onChange({
								sort:
									sort === "vd-asc" ||
									sort === "vd-desc" ||
									sort === "relevance"
										? sort
										: "name",
							})
						}
						options={[
							{ value: "name", label: "Nome" },
							{ value: "relevance", label: "Relevância" },
							{ value: "vd-asc", label: "VD crescente" },
							{ value: "vd-desc", label: "VD decrescente" },
						]}
					/>
					<RpgSearchRangeInput
						label="VD mínima"
						value={filters.vdMin ?? ""}
						onChange={(vdMin) => onChange({ vdMin })}
						min={options.minVD}
						max={options.maxVD}
					/>
					<RpgSearchRangeInput
						label="VD máxima"
						value={filters.vdMax ?? ""}
						onChange={(vdMax) => onChange({ vdMax })}
						min={options.minVD}
						max={options.maxVD}
					/>
				</div>
			</div>
			{labels.length > 0 && (
				<div
					aria-label="Critérios ativos"
					className="mt-1 flex flex-wrap gap-2"
				>
					{labels.map((label) => (
						<span
							key={label}
							className="border border-(--accent)/50 bg-(--accent)/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-(--ink)"
						>
							{label}
						</span>
					))}
				</div>
			)}
		</section>
	);
}
