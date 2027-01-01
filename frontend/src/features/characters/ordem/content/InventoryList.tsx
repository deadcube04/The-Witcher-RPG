import type { CharacterInventoryItem } from "@/shared/contracts/ordem-inventory";
import { inventoryKindLabel } from "@/features/characters/ordem/content/content-options";
import {
	inventoryCategory,
	inventorySpaces,
} from "@/features/characters/ordem/content/inventory-presentation";

const columns =
	"@min-[30rem]/items:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(2.4rem,.45fr)_minmax(2rem,.42fr)_minmax(2.8rem,.65fr)_minmax(4.8rem,.8fr)]";

export function InventoryList({
	items,
	selectedId,
	detailId,
	onSelect,
}: {
	items: CharacterInventoryItem[];
	selectedId?: string;
	detailId: string;
	onSelect: (id: string) => void;
}) {
	return (
		<div className="@container/items min-w-0">
			<div
				aria-hidden="true"
				className={`hidden ${columns} items-center gap-2 border-b border-(--edge)/70 px-3 py-3 text-[10px] font-semibold uppercase tracking-wide text-(--muted) @min-[30rem]/items:grid`}
			>
				<span>Nome</span>
				<span>Tipo</span>
				<span className="text-center">Cat.</span>
				<span className="text-center">Qtd.</span>
				<span className="text-center">Espaços</span>
				<span className="text-right">Estado</span>
			</div>
			<ul className="divide-y divide-(--edge)/70">
				{items.map((item) => {
					const { entry, definition } = item;
					const active = entry.id === selectedId;
					return (
						<li key={entry.id} className="py-1">
							<button
								id={`inventory-row-${entry.id}`}
								type="button"
								aria-pressed={active}
								aria-controls={detailId}
								onClick={() => onSelect(entry.id)}
								className={`grid w-full min-w-0 grid-cols-[minmax(0,1fr)_repeat(3,minmax(2rem,auto))] items-center gap-x-2 gap-y-1 border px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${columns} ${active ? "border-(--accent) bg-(--accent)/15 text-(--ink)" : "border-transparent hover:border-(--edge) hover:bg-(--surface-raised)"}`}
							>
								<span className="col-span-4 min-w-0 font-serif text-xl font-semibold leading-tight wrap-anywhere @min-[30rem]/items:col-span-1 @min-[30rem]/items:text-lg">
									{definition.name}
								</span>
								<span className="min-w-0 text-xs text-(--muted) wrap-anywhere">
									{inventoryKindLabel(definition.kind)}
								</span>
								<span className="min-w-0 text-center text-xs tabular-nums wrap-anywhere">
									<span className="block text-[10px] text-(--muted) @min-[30rem]/items:sr-only">
										Cat.
									</span>
									{inventoryCategory(item)}
								</span>
								<span className="text-center text-xs tabular-nums">
									<span className="block text-[10px] text-(--muted) @min-[30rem]/items:sr-only">
										Qtd.
									</span>
									{entry.quantity}
								</span>
								<span className="min-w-0 text-center text-xs tabular-nums wrap-anywhere">
									<span className="block text-[10px] text-(--muted) @min-[30rem]/items:sr-only">
										Espaços
									</span>
									{inventorySpaces(item)}
								</span>
								<span
									className={`col-span-4 justify-self-start border px-2 py-1 text-xs font-semibold @min-[30rem]/items:col-span-1 @min-[30rem]/items:justify-self-end ${entry.equipped ? "border-(--success)/60 text-(--success)" : "border-(--edge) text-(--muted)"}`}
								>
									{entry.equipped ? "Equipado" : "Guardado"}
								</span>
							</button>
						</li>
					);
				})}
			</ul>
		</div>
	);
}
