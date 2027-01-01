import type { SupplementPower } from "@/shared/contracts/supplement-power";

export function requiresGuidedPowerChoice(
	guidedBasePowers: boolean,
	power: Pick<SupplementPower, "abilityType" | "selected" | "supplementId">,
): boolean {
	return guidedBasePowers &&
		!power.selected &&
		!power.supplementId &&
		["CLASS_POWER", "CLASS_POWER_SHARED"].includes(power.abilityType);
}

export function isGuidedPowerProtected(
	power: Pick<SupplementPower, "selected" | "guidedChoice">,
): boolean {
	return !!power.selected && !!power.guidedChoice;
}
