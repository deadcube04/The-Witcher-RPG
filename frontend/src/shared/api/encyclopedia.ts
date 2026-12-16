import { request } from "@/shared/api/client";
import {
	encyclopediaDetailSchema,
	encyclopediaPageSchema,
	type EncyclopediaCategory,
	type EncyclopediaSearch,
} from "@/shared/contracts/encyclopedia";

export const encyclopediaApi = {
	list: (
		filters: EncyclopediaSearch,
		cursor: string | null,
		signal: AbortSignal,
	) => {
		const query = new URLSearchParams({
			q: filters.q,
			provenance: filters.provenance,
			limit: "24",
		});
		if (cursor) query.set("cursor", cursor);
		return request(
			`/ordem/encyclopedia/${filters.category}?${query}`,
			encyclopediaPageSchema.refine((page) =>
				page.items.every((item) => item.category === filters.category),
			),
			{ signal },
		);
	},
	detail: (category: EncyclopediaCategory, id: string, signal: AbortSignal) =>
		request(
			`/ordem/encyclopedia/${category}/${encodeURIComponent(id)}`,
			encyclopediaDetailSchema.refine(
				(entry) => entry.category === category && entry.id === id,
			),
			{ signal },
		),
};
