import type { OrdemData } from "@/shared/contracts/character-sheet";

type Resources = OrdemData["resources"];
type Resource = Resources["health"];

// Preserve changes made against the old bar while the server calculates
// the new maximum. The server remains the authority on class progression.
function reconcileResource(
	previous: Resource,
	saved: Resource,
	latest: Resource,
	health = false,
): Resource {
	const maxAdjustment = latest.maxAdjustment;
	const maximum = Math.max(0, saved.baseMaximum + maxAdjustment);
	const current = Math.max(
		0,
		saved.current + latest.current - previous.current,
	);
	return {
		...saved,
		maxAdjustment,
		maximum,
		current: health ? current : Math.min(maximum, current),
		temporary: latest.temporary,
	};
}

export function reconcileResources(
	previous: Resources,
	saved: Resources,
	latest: Resources,
): Resources {
	if (latest === previous) return saved;
	return {
		health: reconcileResource(
			previous.health,
			saved.health,
			latest.health,
			true,
		),
		effort: reconcileResource(previous.effort, saved.effort, latest.effort),
		sanity: reconcileResource(previous.sanity, saved.sanity, latest.sanity),
		determination:
			previous.determination && saved.determination && latest.determination
				? reconcileResource(
						previous.determination,
						saved.determination,
						latest.determination,
					)
				: latest.determination === previous.determination
					? saved.determination
					: latest.determination,
	};
}
