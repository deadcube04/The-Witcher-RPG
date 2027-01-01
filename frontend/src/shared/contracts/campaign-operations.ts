import { z } from "zod";
import { idSchema } from "@/shared/contracts/common";

export const operationKindSchema = z.enum([
	"ally",
	"animal",
	"vehicle",
	"danger",
	"hacking",
	"travel",
	"hexatombe",
	"intention",
	"sacrifice",
	"transmission",
	"condition",
	"ritual",
	"form",
]);
export const operationCounterSchema = z.strictObject({
	label: z.string().min(1).max(80),
	value: z.number().int().min(0).max(100000),
	max: z.number().int().min(1).max(100000),
});
export const operationTemplateSchema = z.strictObject({
	initialGoal: z.number().int().positive(),
	initialProgress: z.number().int().nonnegative(),
	initialCounters: z.array(operationCounterSchema),
	id: idSchema,
	supplementId: idSchema,
	sourceName: z.string(),
	kind: operationKindSchema,
	title: z.string(),
	metricLabel: z.string(),
	ruleSummary: z.string(),
	pageStart: z.number().int().positive(),
});
export const operationInputSchema = z.strictObject({
	participantIds: z.array(idSchema).max(30),
	counters: z.array(operationCounterSchema).max(12),
	templateId: idSchema,
	characterId: idSchema.nullable(),
	title: z.string().trim().min(1).max(160),
	progress: z.number().int().min(0).max(100000),
	goal: z.number().int().min(1).max(100000),
	phase: z.string().max(160),
	notes: z.string().max(10000),
	status: z.enum(["active", "resolved", "archived"]),
	revision: z.number().int().min(0),
});
export const operationSchema = operationInputSchema.extend({ id: idSchema });
export const operationsSchema = z.strictObject({
	templates: z.array(operationTemplateSchema),
	records: z.array(operationSchema),
});
export type OperationInput = z.infer<typeof operationInputSchema>;
export type Operation = z.infer<typeof operationSchema>;
export type OperationTemplate = z.infer<typeof operationTemplateSchema>;
export type OperationKind = z.infer<typeof operationKindSchema>;
