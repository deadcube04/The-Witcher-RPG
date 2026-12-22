import { idSchema } from "@/shared/contracts/common";

// The query key carries its immutable context through delayed saves and navigation.
export const sheetRef = (id: string, scope: string, admin = false) =>
	[admin ? "admin" : "campaign", scope, id].join(":");
export function sheetPath(ref: string) {
	const [kind, scope, id] = ref.split(":");
	if (!scope) return "/character-sheets/" + encodeURIComponent(ref);
	const base = kind === "admin" ? "/admin/users/" : "/campaigns/";
	return (
		base + idSchema.parse(scope) + "/character-sheets/" + idSchema.parse(id)
	);
}
export function catalogScope(ref?: string) {
	const [kind, campaignId, characterId] = ref?.split(":") ?? [];
	return kind === "campaign"
		? { campaignId, characterId }
		: { characterId: ref };
}
