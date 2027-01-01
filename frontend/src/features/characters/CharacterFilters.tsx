import { RpgSelect } from "@/components/primitives/RpgControls";
import { RpgSearchInput } from "@/components/primitives/RpgSearchInput";
import type { Campaign } from "@/shared/contracts/campaign";
import type { RpgSystem } from "@/shared/contracts/rpg-system";
import type { ListFilters } from "@/shared/hooks/useListFilters";

export function CharacterFilters({
	filters,
	systems,
	campaigns,
	onChange,
}: {
	filters: ListFilters;
	systems: RpgSystem[];
	campaigns: Campaign[];
	onChange: (patch: Partial<ListFilters>) => void;
}) {
	return (
		<div className="mb-4 grid grid-cols-2 items-end gap-3 border-b border-(--edge)/65 pb-3 @min-[34rem]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] [&>div:first-child]:col-span-2 @min-[34rem]:[&>div:first-child]:col-span-1 [&_input]:rounded-none! [&_.ant-select-selector]:rounded-none!">
			<RpgSearchInput
				label="Buscar ficha"
				archiveSearch
				value={filters.q}
				onChange={(q) => onChange({ q })}
			/>
			<RpgSelect
				label="Sistema"
				value={filters.systemId}
				onChange={(systemId) => onChange({ systemId })}
				options={[
					{ value: "", label: "Todos" },
					...systems.map((item) => ({ value: item.id, label: item.name })),
				]}
			/>
			<RpgSelect
				label="Vínculo"
				value={filters.campaignId}
				onChange={(campaignId) => onChange({ campaignId })}
				options={[
					{ value: "", label: "Todos" },
					{ value: "standalone", label: "Sem campanha" },
					{ value: "linked", label: "Vinculadas a campanhas" },
					...campaigns.map((item) => ({ value: item.id, label: item.name })),
				]}
			/>
		</div>
	);
}
