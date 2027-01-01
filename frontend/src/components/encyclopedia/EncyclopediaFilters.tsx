import { RpgSearchInput } from "@/components/primitives/RpgSearchInput";
import {
	categoryLabels,
	type EncyclopediaSearch,
} from "@/shared/contracts/encyclopedia";
export function EncyclopediaFilters({
	filters,
	onApply,
}: {
	filters: EncyclopediaSearch;
	onApply: (filters: EncyclopediaSearch) => void;
}) {
	return (
		<div className="flex flex-wrap items-end gap-3 [&>div]:min-w-0 [&>div]:flex-1 [&>div]:basis-48">
			<RpgSearchInput
				label={`Buscar em ${categoryLabels[filters.category]}`}
				appearance="paper"
				archiveSearch
				value={filters.q}
				onChange={(q) =>
					onApply({
						...filters,
						q: Array.from(q.trim()).slice(0, 160).join(""),
					})
				}
			/>
		</div>
	);
}
