import { enabledSupplements, type Campaign } from "@/shared/contracts/campaign";
import type { Supplement } from "@/shared/contracts/supplement";

// The combined view is for display and rule lookup, never a persisted source ID.
export function activeSupplementIds(
	campaign?: Campaign,
	legacy?: string | null,
	ids?: string[],
): string[] {
	return campaign
		? enabledSupplements(campaign.settings).map((entry) => entry.id)
		: (ids ?? (legacy ? [legacy] : []));
}
export function campaignRuleIds(campaign: Campaign): string[] {
	return enabledSupplements(campaign.settings).flatMap(
		(entry) => entry.ruleIds,
	);
}
export function combinedSupplement(
	catalog: Supplement[] | undefined,
	ids: string[],
): Supplement | undefined {
	const active = (catalog ?? []).filter((entry) => ids.includes(entry.id));
	const first = active[0];
	if (!first || active.length !== ids.length) return undefined;
	return {
		...first,
		name: active.map((entry) => entry.name).join(" + "),
		categories: Array.from(
			new Set(active.flatMap((entry) => entry.categories)),
		),
		rules: active.flatMap((entry) => entry.rules),
		survivor: active.find((entry) => entry.survivor)?.survivor ?? null,
	};
}
