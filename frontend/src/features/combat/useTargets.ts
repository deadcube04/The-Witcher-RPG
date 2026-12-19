import { useQueries } from "@tanstack/react-query";

import { threatQuery } from "@/features/combat/queries";
import { emptyDefense, type Part, type Target } from "@/features/combat/draft";

import type { Unit } from "@/shared/contracts/combat";
export function useTargets(units: Unit[], parts: Part[], overrides: Target[]) {
	const ids = [
		...new Set(
			units.filter((u) => u.kind === "threat").map((u) => u.referenceId),
		),
	];
	const catalog = useQueries({ queries: ids.map(threatQuery) });
	return units.map((u) => {
		const saved = overrides.find((t) => t.id === u.id);
		const info = catalog[ids.indexOf(u.referenceId)]?.data?.creature;
		const suggestions = parts.map(
			(v) =>
				u.defenses?.[v.type.trim().toLowerCase()] ??
				u.defenses?.dano ??
				emptyDefense(),
		);
		const target: Target = {
			id: u.id,
			outcome: saved?.outcome ?? "full",
			defenses: suggestions.map((d, i) => saved?.defenses[i] ?? d),
		};
		return { target, unit: u, suggestions, info };
	});
}
