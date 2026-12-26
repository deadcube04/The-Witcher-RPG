import { z } from "zod";

export const categories = [
	"weapons",
	"rituals",
	"origins",
	"trails",
	"classes",
	"modifications",
	"powers",
	"equipment",
	"cursed-items",
	"rules",
	"elements",
] as const;
export const categorySchema = z.enum(categories);
export type EncyclopediaCategory = z.infer<typeof categorySchema>;
export const provenanceSchema = z.enum(["all", "official", "homebrew"]);
export const encyclopediaSearchSchema = z.object({
	category: categorySchema.catch("weapons"),
	q: z
		.string()
		.transform((value) => Array.from(value.trim()).slice(0, 160).join(""))
		.catch(""),
	provenance: provenanceSchema.catch("all"),
});
export type EncyclopediaSearch = z.infer<typeof encyclopediaSearchSchema>;
export const categoryLabels: Record<EncyclopediaCategory, string> = {
	elements: "Elementos",
	weapons: "Armas",
	rituals: "Rituais",
	origins: "Origens",
	trails: "Trilhas",
	classes: "Classes",
	modifications: "Melhorias",
	powers: "Poderes",
	equipment: "Equipamentos",
	"cursed-items": "Itens Amaldiçoados",
	rules: "Regras",
};
const text = z.string().nullish();
const number = z.number().nullish();
const referenceSchema = z.object({
	supplement: z.object({ id: z.string(), name: z.string() }).nullable(),
	pageStart: z.number().int().nullable(),
	pageEnd: z.number().int().nullable(),
	sourceRef: z.string().nullable(),
});
export type EncyclopediaReference = z.infer<typeof referenceSchema>;
const attributesSchema = z.discriminatedUnion("category", [
	z.object({ category: z.literal("elements"), guidePhrase: text }),
	z.object({
		category: z.literal("weapons"),
		inventoryCategory: number,
		damage: text,
		critical: text,
		range: text,
	}),
	z.object({
		category: z.literal("rituals"),
		element: text,
		circle: number,
		execution: text,
		range: text,
	}),
	z.object({ category: z.literal("origins") }),
	z.object({
		category: z.literal("trails"),
		classId: z.uuid().nullable(),
		className: text,
	}),
	z.object({
		category: z.literal("classes"),
		slug: z.string(),
		initialPv: number,
		initialPe: number,
		initialSan: number,
	}),
	z.object({
		category: z.literal("modifications"),
		appliesTo: z.array(z.string()).nullish(),
		categoryIncrease: number,
	}),
	z.object({ category: z.literal("powers"), abilityType: text, element: text }),
	z.object({
		category: z.literal("equipment"),
		itemType: text,
		inventoryCategory: number,
		spaces: number,
	}),
	z.object({
		category: z.literal("cursed-items"),
		itemType: text,
		inventoryCategory: number,
		spaces: number,
	}),
	z.object({
		category: z.literal("rules"),
		family: text,
		optional: z.boolean().nullish(),
	}),
]);
const summaryShape = {
	id: z.string(),
	category: categorySchema,
	name: z.string(),
	provenance: z.enum(["official", "homebrew"]),
	summary: z.string().nullable(),
	references: z.array(referenceSchema),
	attributes: attributesSchema,
};
export const encyclopediaSummarySchema = z
	.object(summaryShape)
	.refine((value) => value.category === value.attributes.category);
export type EncyclopediaSummary = z.infer<typeof encyclopediaSummarySchema>;
const properties = z.array(
	z.object({
		label: z.string(),
		value: z.union([z.string(), z.number(), z.boolean()]),
	}),
);
const abilities = z.array(
	z.object({
		id: z.string(),
		name: z.string(),
		description: z.string().nullable(),
		effect: z.string().nullable(),
		prerequisites: z.string().nullable(),
		references: z.array(referenceSchema),
	}),
);
const progression = z.array(
	z.object({
		kind: z.enum(["choice", "trail", "transition"]).optional(),
		bonus: z.string().optional(),
		unit: z.string(),
		value: z.number(),
		name: z.string(),
		effect: z.string().nullable(),
		requirements: z.string().nullable(),
		abilityId: z.string().optional(),
		references: z.array(referenceSchema),
	}),
);
const detailsSchema = z.discriminatedUnion("category", [
	z.object({ category: z.literal("elements"), properties }),
	z.object({ category: z.literal("weapons"), properties }),
	z.object({ category: z.literal("equipment"), properties }),
	z.object({ category: z.literal("cursed-items"), properties }),
	z.object({ category: z.literal("modifications"), properties }),
	z.object({
		category: z.literal("origins"),
		properties,
		abilities,
		progression,
	}),
	z.object({
		category: z.literal("trails"),
		properties,
		abilities,
		progression,
	}),
	z.object({
		category: z.literal("classes"),
		powers: progression,
		properties,
		abilities,
		progression,
	}),
	z.object({
		category: z.literal("powers"),
		properties,
		links: z.array(
			z.object({
				id: z.string(),
				name: z.string(),
				category: z.enum(["classes", "trails"]),
			}),
		),
	}),
	z.object({
		category: z.literal("rituals"),
		properties,
		versions: z.array(
			z.object({
				version: z.string(),
				peCost: z.number().nullable(),
				additionalPeCost: z.number().nullable(),
				requiredCircle: z.number().nullable(),
				affinityRequired: z.boolean().nullable(),
				effect: z.string().nullable(),
				references: z.array(referenceSchema),
			}),
		),
	}),
	z.object({
		category: z.literal("rules"),
		properties,
		relatedRules: z.array(
			z.object({ id: z.string(), name: z.string(), relation: z.string() }),
		),
	}),
]);
export const encyclopediaDetailSchema = z
	.object({
		...summaryShape,
		description: z.string().nullable(),
		details: detailsSchema,
	})
	.refine(
		(value) =>
			value.category === value.attributes.category &&
			value.category === value.details.category,
	);
export type EncyclopediaDetail = z.infer<typeof encyclopediaDetailSchema>;
export const encyclopediaPageSchema = z.object({
	items: z.array(encyclopediaSummarySchema),
	nextCursor: z.string().nullable(),
	categoryHasEntries: z.boolean(),
});
