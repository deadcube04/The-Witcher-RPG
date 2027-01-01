import type { ComponentType } from "react";
import type { Campaign } from "@/shared/contracts/campaign";
import { z } from "zod";
import {
	type CharacterInput,
	ordemDataSchema,
} from "@/shared/contracts/character-sheet";
import { createOrdemData } from "@/shared/contracts/defaults";
import { OrdemEditor } from "@/features/characters/ordem/OrdemEditor";
import { OrdemView } from "@/features/characters/ordem/OrdemView";

export type SheetEditorProps = {
	npc?: boolean;
	assistedLevelUp?: boolean;
	value: CharacterInput["systemData"];
	onChange: (value: CharacterInput["systemData"]) => void;
	disabled?: boolean;
	campaign?: Campaign;
	supplementId?: string | null;
	supplementIds?: string[];
	onSupplementsChange?: (ids: string[], ruleIds: string[]) => void;
	onSupplementChange?: (value: string | null) => void;
	supplementRuleIds?: string[];
	onSupplementRulesChange?: (value: string[]) => void;
};
export type SheetViewProps = {
	npc?: boolean;
	value: CharacterInput["systemData"];
	onChange?: (value: CharacterInput["systemData"]) => void;
};
export type CharacterSheetDefinition = {
	slug: string;
	sections: readonly string[];
	fields: readonly string[];
	schema: z.ZodType<CharacterInput["systemData"]>;
	createData: () => CharacterInput["systemData"];
	Editor?: ComponentType<SheetEditorProps>;
	View?: ComponentType<SheetViewProps>;
};
const definitions: CharacterSheetDefinition[] = [
	{
		slug: "ordem-paranormal",
		sections: ["Identidade", "Atributos", "Recursos"],
		fields: [
			"nex",
			"classId",
			"originId",
			"defenseAbilities",
			"defenseConditions",
			"attributes",
			"resources",
		],
		schema: ordemDataSchema,
		createData: createOrdemData,
		Editor: OrdemEditor,
		View: OrdemView,
	},
	{
		slug: "dungeons-and-dragons",
		sections: ["Identidade"],
		fields: [],
		schema: z.strictObject({ kind: z.literal("dungeons-and-dragons") }),
		createData: () => ({ kind: "dungeons-and-dragons" }),
	},
	{
		slug: "witcher",
		sections: ["Identidade"],
		fields: [],
		schema: z.strictObject({ kind: z.literal("witcher") }),
		createData: () => ({ kind: "witcher" }),
	},
];
export const characterSheetRegistry = {
	get: (slug: string) =>
		definitions.find((definition) => definition.slug === slug),
};
