import { encyclopediaApi } from "@/shared/api/encyclopedia";
import type {
	EncyclopediaDetail,
	EncyclopediaSummary,
} from "@/shared/contracts/encyclopedia";

type Category = "classes" | "trails";
export type ClassRules = Extract<
	EncyclopediaDetail["details"],
	{ category: "classes" }
>;
export type TrailRules = Extract<
	EncyclopediaDetail["details"],
	{ category: "trails" }
>;
export type Gain = ClassRules["progression"][number];

export function catalog(user: string, category: Category) {
	return {
		queryKey: ["class-guide", user, category],
		staleTime: 60_000,
		retry: false,
		queryFn: async ({ signal }: { signal: AbortSignal }) => {
			const items: EncyclopediaSummary[] = [];
			let cursor: string | null = null;
			do {
				const page = await encyclopediaApi.list(
					{ category, q: "", provenance: "all" },
					cursor,
					signal,
				);
				items.push(...page.items);
				cursor = page.nextCursor;
			} while (cursor);
			return items;
		},
	};
}
export function recordOptions(user: string, category: Category, id: string) {
	return {
		queryKey: ["class-guide", user, category, id],
		enabled: !!id,
		staleTime: 60_000,
		retry: false,
		queryFn: ({ signal }: { signal: AbortSignal }) =>
			encyclopediaApi.detail(category, id, signal),
	};
}
