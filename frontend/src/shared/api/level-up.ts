import { z } from "zod";
import { request } from "@/shared/api/client";
import { sheetPath } from "@/shared/api/sheet-path";
import { characterSchema } from "@/shared/contracts/character-sheet";
import { queryOptions } from "@tanstack/react-query";

export const levelUpGain = z.strictObject({
	kind: z.string(),
	name: z.string(),
	detail: z.string(),
	milestone: z.number(),
	abilityId: z.uuid().optional(),
	resolved: z.string().optional(),
	count: z.number().int().optional(),
	maxCircle: z.number().int().optional(),
});
export const levelUpEvent = z.strictObject({
	id: z.uuid(),
	fromNex: z.number(),
	toNex: z.number(),
	fromLevel: z.number().nullable(),
	toLevel: z.number().nullable(),
	initial: z.boolean(),
	gains: z.array(levelUpGain),
	createdAt: z.string(),
	completedAt: z.string().nullable(),
});
export type LevelUpEvent = z.infer<typeof levelUpEvent>;
export type LevelUpGain = z.infer<typeof levelUpGain>;
export type AdvanceKind = "nex" | "level";
export const levelUpKey = (ref: string) =>
	["characters", ref, "level-ups"] as const;
export const levelUpQuery = (ref: string) =>
	queryOptions({
		queryKey: levelUpKey(ref),
		refetchOnMount: "always",
		queryFn: ({ signal }) =>
			request(sheetPath(ref) + "/level-ups", levelUpEvent.array(), { signal }),
	});
export const levelUpApi = {
	advance: (ref: string, kind: AdvanceKind, expectedRevision: number) =>
		request(sheetPath(ref) + "/level-ups", characterSchema, {
			method: "POST",
			body: JSON.stringify({ kind, expectedRevision }),
		}),
	complete: (ref: string, eventId: string) =>
		request(
			sheetPath(ref) + "/level-ups/" + eventId + "/complete",
			z.undefined(),
			{ method: "POST" },
		),
	resolve: (ref: string, eventId: string, index: number, value: string) =>
		request(
			sheetPath(ref) + "/level-ups/" + eventId + "/resolve",
			z.undefined(),
			{ method: "POST", body: JSON.stringify({ index, value }) },
		),
};
