import type { QueryClient } from "@tanstack/react-query";
import { keys, queries } from "@/shared/api/queries";
import { levelUpQuery } from "@/shared/api/level-up";

export async function refreshLevelUpSheet(client: QueryClient, sheetRef: string) {
	// All previously started reads must finish or be cancelled before issuing
	// authoritative post-mutation reads, including queries observed by disabled
	// choice controls during the save.
	await Promise.all([
		client.cancelQueries({ queryKey: keys.character(sheetRef) }),
		client.cancelQueries({ queryKey: keys.ritualCatalog("", undefined, sheetRef) }),
	]);
	await client.invalidateQueries({
		queryKey: keys.characters,
		refetchType: "none",
	});
	const [character, skills] = await Promise.all([
		client.fetchQuery({ ...queries.character(sheetRef), staleTime: 0 }),
		client.fetchQuery({ ...queries.skills(sheetRef), staleTime: 0 }),
		client.fetchQuery({ ...queries.powers(sheetRef), staleTime: 0 }),
		client.fetchQuery({ ...queries.rituals(sheetRef), staleTime: 0 }),
		client.fetchQuery({ ...queries.attacks(sheetRef), staleTime: 0 }),
		client.fetchQuery({ ...levelUpQuery(sheetRef), staleTime: 0 }),
		client.fetchQuery({ ...queries.ritualCatalog("", sheetRef), staleTime: 0 }),
	]);
	return { character, skills };
}
