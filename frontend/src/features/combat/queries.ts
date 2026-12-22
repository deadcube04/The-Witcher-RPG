import { can } from "@/shared/api/access";
import { queryOptions } from "@tanstack/react-query";
import { combatApi } from "@/shared/api/combat";
import { bestiaryApi } from "@/shared/api/domains";
import { keys } from "@/shared/api/queries";
import type { Scene, Intent, Command } from "@/shared/contracts/combat";
export const activeQuery = queryOptions({
	queryKey: ["combat", "active"],
	queryFn: ({ signal }) => combatApi.active(signal),
	refetchOnWindowFocus: "always",
	refetchInterval: 15000,
});
export const sceneQuery = (id: string) =>
	queryOptions({
		queryKey: ["combat", "scene", id],
		queryFn: ({ signal }) => combatApi.get(id, signal),
		enabled: !!id,
		refetchOnWindowFocus: "always",
	});
export const threatQuery = (id: string) =>
	queryOptions({
		queryKey: keys.bestiaryEntry(id, {}),
		queryFn: ({ signal }) => bestiaryApi.get(id, {}, signal),
		enabled: !!id && can("bestiary"),
		staleTime: 60000,
	});
export function command(
	scene: Scene,
	intent: Intent,
	previewKey?: string,
): Command {
	return {
		...intent,
		previewKey,
		expectedRevision: scene.revision,
		expectedSheets: scene.participants
			.filter((p) => p.kind === "agent")
			.map((p) => ({ id: p.referenceId, revision: p.revision })),
	};
}
