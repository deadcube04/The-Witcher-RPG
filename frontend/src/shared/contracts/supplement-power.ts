import { z } from "zod";
import { idSchema } from "@/shared/contracts/common";

export const supplementPowerSchema = z.strictObject({
	nexBased: z.boolean().optional(),
	automatic: z.boolean().optional(),
	guidedChoice: z.boolean().optional(),
	choiceKind: z.enum(["improve-dt", "ritual-mastery"]).optional(),
	choiceTargets: z
		.array(
			z.strictObject({
				id: idSchema,
				name: z.string(),
				effectText: z.string(),
				rank: z.number().int(),
				maxRank: z.number().int(),
				available: z.boolean(),
			}),
		)
		.optional(),
	id: idSchema,
	supplementId: idSchema.optional(),
	name: z.string(),
	abilityType: z.string(),
	effectText: z.string(),
	prerequisiteText: z.string().nullable(),
	affinityEffect: z.string().nullable(),
	sourcePage: z.number().int(),
	requiredProgression: z.number().nullable(),
	selected: z.boolean(),
});
export type SupplementPower = z.infer<typeof supplementPowerSchema>;
