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
		<div className="mb-5 grid grid-cols-2 gap-3 rounded-xl bg-(--surface) p-3 @min-[36rem]:grid-cols-3 [&>div:first-child]:col-span-2 @min-[36rem]:[&>div:first-child]:col-span-1">
			<RpgSearchInput
				label="Buscar ficha"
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
