import type { CharacterInventoryItem } from "@/shared/contracts/ordem-inventory";

export function inventoryCategory(item: CharacterInventoryItem): string {
	return item.effectiveCategory === null ? "—" : String(item.effectiveCategory);
}

export function inventorySpaces(item: CharacterInventoryItem): string {
	const spaces = item.definition.exactSpaces ?? item.definition.spaces;
	return spaces === null
		? "Não cadastrado"
		: String(spaces * item.entry.quantity);
}
