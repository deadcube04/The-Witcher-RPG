import { z } from "zod";
import { idSchema } from "@/shared/contracts/common";

const weaponStatsSchema = z.strictObject({
	damage: z.string(),
	threshold: z.number().int(),
	rangeText: z.string(),
	bonus: z.number().int(),
});

export const supplementModificationSchema = z.strictObject({
	id: idSchema,
	name: z.string(),
	effectSummary: z.string(),
	categoryIncrease: z.number().int(),
	sourcePage: z.number().int(),
	appliesTo: z.array(z.string()),
	selected: z.boolean(),
	applicable: z.boolean(),
	curse: z.boolean(),
	element: z.string(),
	before: weaponStatsSchema,
	after: weaponStatsSchema,
});

export type EquipmentOption = z.infer<typeof supplementModificationSchema>;
