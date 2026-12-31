import {
	RpgButton,
	RpgSelect,
	type SelectOption,
} from "@/components/primitives/RpgControls";
import { PiPlusThin } from "react-icons/pi";
import { RpgSearchInput } from "@/components/primitives/RpgSearchInput";

export function ContentPanelHeader({
	count,
	query,
	onQueryChange,
	filter,
	onFilterChange,
	filterLabel,
	filterOptions,
	onAdd,
	title,
	readiness = false,
}: {
	count: number;
	query: string;
	onQueryChange: (value: string) => void;
	filter: string;
	onFilterChange: (value: string) => void;
	filterLabel: string;
	filterOptions: SelectOption[];
	onAdd: () => void;
	title?: string;
	readiness?: boolean;
}) {
	if (readiness) {
		return (
			<header className="@container mb-3 shrink-0 border-b border-(--edge) pb-3 [@media(min-width:1024px)_and_(min-height:700px)_and_(max-height:850px)]:mb-1.5 [@media(min-width:1024px)_and_(min-height:700px)_and_(max-height:850px)]:pb-1.5 [@media(min-width:1024px)_and_(min-height:700px)_and_(max-height:850px)]:[&_label]:text-xs [@media(min-width:1024px)_and_(min-height:700px)_and_(max-height:850px)]:[&_.ant-btn]:min-h-9! [@media(min-width:1024px)_and_(min-height:700px)_and_(max-height:850px)]:[&_.ant-select]:min-h-9! [@media(min-width:1024px)_and_(min-height:700px)_and_(max-height:850px)]:[&_.ant-input-affix-wrapper]:min-h-9! [@media(min-width:1024px)_and_(min-height:700px)_and_(max-height:850px)]:[&_.ant-btn]:px-3!">
				<div className="grid min-w-0 items-end gap-2 @min-[35rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] @min-[60rem]:grid-cols-[minmax(11rem,1fr)_minmax(12rem,1.4fr)_minmax(8rem,0.75fr)_auto] [@media(min-width:1024px)_and_(min-height:700px)_and_(max-height:850px)]:@min-[40rem]:grid-cols-[minmax(8rem,1fr)_minmax(9rem,1.2fr)_minmax(7rem,0.8fr)_auto] [@media(min-width:1024px)_and_(min-height:700px)_and_(max-height:850px)]:gap-1.5">
					<div className="min-w-0 @min-[35rem]:col-span-full @min-[60rem]:col-span-1 [@media(min-width:1024px)_and_(min-height:700px)_and_(max-height:850px)]:@min-[40rem]:col-span-1">
						{title && (
							<h3 className="font-serif text-2xl font-semibold leading-tight [@media(min-width:1024px)_and_(min-height:700px)_and_(max-height:850px)]:text-lg">
								{title}
							</h3>
						)}
						<p
							className="mt-1 font-mono text-xs uppercase tracking-wide text-(--muted) [@media(min-width:1024px)_and_(min-height:700px)_and_(max-height:850px)]:mt-0"
							aria-live="polite"
						>
							{count} {count === 1 ? "registro" : "registros"}
						</p>
					</div>
					<RpgSearchInput
						label="Buscar nos seus registros"
						appearance="paper"
						archiveSearch
						value={query}
						onChange={onQueryChange}
					/>
					<RpgSelect
						label={filterLabel}
						value={filter}
						onChange={onFilterChange}
						options={filterOptions}
					/>
					<RpgButton onClick={onAdd}>
						<span className="inline-flex items-center gap-2">
							<PiPlusThin aria-hidden="true" className="size-5" />
							Adicionar
						</span>
					</RpgButton>
				</div>
			</header>
		);
	}
	return (
		<div className="mb-5 space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<p className="text-xs uppercase tracking-[0.2em] opacity-65">
					{count} {count === 1 ? "registro" : "registros"}
				</p>
				<RpgButton onClick={onAdd}>+ Adicionar</RpgButton>
			</div>
			<div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
				<RpgSearchInput
					label="Buscar nos seus registros"
					value={query}
					onChange={onQueryChange}
				/>
				<RpgSelect
					label={filterLabel}
					value={filter}
					onChange={onFilterChange}
					options={filterOptions}
				/>
			</div>
		</div>
	);
}
