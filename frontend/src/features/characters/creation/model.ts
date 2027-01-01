import { validInitialAttributes } from "@/features/characters/creation/attribute-budget";
import { z } from "zod";
import {
	characterInputSchema,
	characterSchema,
} from "@/shared/contracts/character-sheet";
import { characterOptionsSchema } from "@/shared/contracts/character-options";
import { characterSkillUpdateSchema } from "@/shared/contracts/character-skill";
import { ordemInventoryDefinitionSchema } from "@/shared/contracts/ordem-inventory";
import { ordemRitualDefinitionSchema } from "@/shared/contracts/ordem-ritual";
import { supplementPowerSchema } from "@/shared/contracts/supplement-power";
import { request } from "@/shared/api/client";
import type { CharacterInput } from "@/shared/contracts/character-sheet";
export const phases = [
	"identity",
	"class",
	"attributes",
	"arsenal",
	"review",
] as const;
export type Phase = (typeof phases)[number];
export const phaseLabels = {
	identity: "Identidade",
	class: "Classe e origem",
	attributes: "Atributos e perícias",
	arsenal: "Arsenal",
	review: "Revisão",
} satisfies Record<Phase, string>;
export const tabs = ["powers", "rituals", "items"] as const;
export type Tab = (typeof tabs)[number];
export type OptionalChoice = Tab | "skills";
export const tabLabels = {
	powers: "Poderes",
	rituals: "Rituais",
	items: "Inventário",
} satisfies Record<Tab, string>;
export const narrative = [
	["description", "Descrição"],
	["appearance", "Aparência"],
	["personality", "Personalidade"],
	["background", "História"],
	["objective", "Objetivo"],
] as const;
export type Decision =
	| "name"
	| "rules"
	| "progression"
	| "story"
	| "class"
	| "origin"
	| "trail"
	| "attributes"
	| OptionalChoice;
export type Go = (phase: Phase, decision?: Decision) => void;
export const selectionsSchema = z.object({
	skills: z.array(characterSkillUpdateSchema),
	powers: z.array(z.uuid()),
	rituals: z.array(z.uuid()),
	items: z.array(
		z.object({ id: z.uuid(), quantity: z.number().int().min(1).max(999) }),
	),
});
export type Selections = z.infer<typeof selectionsSchema>;
export const emptySelections: Selections = {
	skills: [],
	powers: [],
	rituals: [],
	items: [],
};
export const legacySchema = z.object({
	version: z.literal(1),
	creationId: z.uuid(),
	input: characterInputSchema.extend({
		name: z.string(),
		description: z.string(),
		appearance: z.string(),
		personality: z.string(),
		background: z.string(),
		objective: z.string(),
	}),
	selections: selectionsSchema,
	step: z.number().int().min(0).max(12),
	completed: z.array(z.number().int().min(0).max(12)),
	skipped: z.array(z.number().int().min(7).max(10)),
});
export const draftSchema = legacySchema
	.extend({
		version: z.literal(2),
		phase: z.enum(phases),
		completed: z.array(z.enum(phases)),
		skipped: z.array(z.enum(["skills", ...tabs])),
	})
	.omit({ step: true });
export type Draft = z.infer<typeof draftSchema>;
const assistedCreationSchema = z.object({
	initialNex: z.number().int().min(0).max(99),
	initialLevel: z.number().int().min(1).max(20).nullable(),
	trailAvailable: z.boolean(),
	automaticPowers: z.array(z.object({
		id: z.uuid(),
		name: z.string(),
		detail: z.string(),
		milestone: z.number(),
	})),
	skills: z.object({
		total: z.number().int().nonnegative(),
		fixedIds: z.array(z.uuid()),
		groups: z.array(z.object({
			label: z.string(),
			alternatives: z.array(z.array(z.uuid())),
		})),
		masterChoices: z.number().int().nonnegative(),
		notes: z.array(z.string()),
	}),
});
export type AssistedCreation = z.infer<typeof assistedCreationSchema>;

const contextSchema = z.object({
	assistedCreation: assistedCreationSchema.nullish().default(null),
	options: characterOptionsSchema,
	items: z.array(ordemInventoryDefinitionSchema),
	rituals: z.array(ordemRitualDefinitionSchema),
	powers: z.array(supplementPowerSchema),
	resources: z
		.object({
			health: z.object({ maximum: z.number() }),
			effort: z.object({ maximum: z.number() }),
			sanity: z.object({ maximum: z.number() }),
			determination: z.object({ maximum: z.number() }).nullable(),
		})
		.nullable(),
});
export type CreationContext = z.infer<typeof contextSchema>;
export const creationApi = {
	context: (
		input: Pick<
			CharacterInput,
			| "systemId"
			| "campaignId"
			| "supplementId"
			| "supplementIds"
			| "supplementRuleIds"
			| "systemData"
		>,
		signal: AbortSignal,
	) =>
		request("/character-sheets/creation-context", contextSchema, {
			method: "POST",
			body: JSON.stringify(input),
			signal,
		}),
	complete: (draft: Draft) =>
		request("/character-sheets/creation", characterSchema, {
			method: "POST",
			body: JSON.stringify({
				input: draft.input,
				creationId: draft.creationId,
				...draft.selections,
			}),
		}),
};

export type Issue = { phase: Phase; decision: Decision; label: string };
export function pendingChoices(input: CharacterInput): Issue[] {
	const result: Issue[] = [];
	if (
		!input.name.trim() ||
		new TextEncoder().encode(input.name.trim()).length > 160
	)
		result.push({
			phase: "identity",
			decision: "name",
			label: input.name.trim() ? "Encurtar o nome" : "Informar o nome",
		});
	if (narrative.some(([key]) => input[key].length > 10000))
		result.push({
			phase: "identity",
			decision: "story",
			label: "Encurtar os textos para até 10.000 caracteres",
		});
	const d = input.systemData;
	if (d.kind === "ordem-paranormal") {
		if (!validInitialAttributes(d.attributes))
			result.push({
				phase: "attributes",
				decision: "attributes",
				label:
					"Distribuir os pontos iniciais, com máximo de 3 por atributo e apenas um atributo em 0",
			});
		if (d.progressionMode === "survivor") {
			if (!d.survivorClassId || !d.survivorStage)
				result.push({
					phase: "identity",
					decision: "progression",
					label: "Definir o estágio",
				});
			if ((d.survivorStage ?? 1) >= 2 && !d.survivorTrailId)
				result.push({
					phase: "class",
					decision: "trail",
					label: "Escolher trilha de sobrevivente",
				});
		} else if (!d.classId)
			result.push({
				phase: "class",
				decision: "class",
				label: "Escolher classe",
			});
	}
	if (!result.length && !characterInputSchema.safeParse(input).success)
		result.push({
			phase: "identity",
			decision: "rules",
			label: "Revisar os dados da ficha",
		});
	return result;
}

export function countSelected(value: Selections, key: OptionalChoice): number {
	return key === "items"
		? value.items.reduce((total, item) => total + item.quantity, 0)
		: value[key].length;
}
