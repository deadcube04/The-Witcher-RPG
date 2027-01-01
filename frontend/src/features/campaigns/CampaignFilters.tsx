import { RpgSelect } from "@/components/primitives/RpgControls";
import { RpgSearchInput } from "@/components/primitives/RpgSearchInput";
import type { RpgSystem } from "@/shared/contracts/rpg-system";
import type { ListFilters } from "@/shared/hooks/useListFilters";

export function CampaignFilters({
	filters,
	systems,
	onChange,
}: {
	filters: ListFilters;
	systems: RpgSystem[];
	onChange: (patch: Partial<ListFilters>) => void;
}) {
	return (
		<div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
			<RpgSearchInput
				label="Buscar campanha"
				appearance="paper"
				archiveSearch
				value={filters.q}
				onChange={(q) => onChange({ q })}
			/>
			<RpgSelect
				label="Sistema"
				value={filters.systemId}
				onChange={(systemId) => onChange({ systemId })}
				options={[
					{ value: "", label: "Todos os sistemas" },
					...systems.map((item) => ({ value: item.id, label: item.name })),
				]}
			/>
		</div>
	);
}
