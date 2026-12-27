import { z } from "zod";
import { bestiaryIdSchema as id } from "@/shared/contracts/bestiary";
const str = z.string(),
	n = z.int(),
	bool = z.boolean(),
	optionalId = id.or(z.literal(""));
const time = z.iso.datetime({ offset: true });
const resource = z.enum(["PV", "PE", "SAN", "PD"]);
const bar = z.strictObject({ current: n, maximum: n, temporary: n });
const life = z.strictObject({
	status: z.enum(["alive", "down", "dying", "dead"]),
	failures: n.min(0).max(3),
	lastHit: optionalId,
	fellBy: optionalId,
	killedBy: optionalId,
});
export const definition = z.strictObject({
	id,
	name: str,
	description: str,
	nature: z.enum(["positive", "negative"]),
});
const effect = z.strictObject({ id, definition, started: n, expires: n });
const defense = z.strictObject({
	vulnerable: bool,
	resistant: bool,
	immune: bool,
	reduction: n,
});
const unit = z.strictObject({
	npc: bool.optional(),
	defenses: z.record(str, defense).optional(),
	id,
	kind: z.enum(["agent", "threat", "npc"]),
	name: str,
	referenceId: optionalId,
	position: n,
	initiative: n,
	withdrawn: bool,
	revision: n,
	resources: z.strictObject({
		PV: bar,
		PE: bar.optional(),
		SAN: bar.optional(),
		PD: bar.optional(),
	}),
	...life.shape,
	effects: z.array(effect),
});
export const summary = z.strictObject({
	id,
	campaignId: id,
	campaignName: str,
	systemId: id,
	name: str,
	status: z.enum(["active", "ended"]),
	revision: n,
	round: n,
	currentParticipantId: optionalId,
	startedAt: time,
	endedAt: time.nullable(),
});
export const sceneSchema = summary.extend({
	participants: z.array(unit),
	initial: z.array(unit).optional(),
});
export const activeSchema = z.strictObject({ scene: sceneSchema.nullable() });
const sheet = z.strictObject({ id, revision: n });
export const changeSchema = z.strictObject({
	revision: n,
	sheets: z.array(sheet),
	ended: bool,
});
export const responseSchema = z.strictObject({
	scene: sceneSchema,
	receipt: z.strictObject({ commandId: id, revision: n, sheets: z.array(id) }),
});
const part = z.strictObject({
	type: str,
	formula: str,
	dice: z.array(n).nullable(),
	total: n.nullable(),
	bonus: n,
});
const target = z.strictObject({
	id,
	outcome: z.enum(["full", "half", "zero"]),
	defenses: z.array(defense),
});
const action = z.strictObject({
	authorId: id,
	type: z.enum(["attack", "ritual", "ability"]),
	referenceId: optionalId,
	name: str,
	version: str,
	reaction: bool,
	outcome: z.enum(["hit", "miss", "heal", "none"]),
	attribute: str,
	skill: str,
	diceCount: n,
	rolls: z.array(n),
	natural: n,
	bonus: n,
	threshold: n,
	multiplier: n,
	parts: z.array(part),
	targets: z.array(target),
});
const adjustment = z.strictObject({
	id,
	resource,
	operation: z.enum(["set", "damage", "heal", "success", "failure"]),
	value: n.nullable(),
});
const calc = z.strictObject({
	bonusMultiplied: z.boolean().optional(),
	suggested: defense.optional(),
	type: str,
	raw: n,
	multiplier: n,
	bonus: n,
	defense,
	value: n,
});
const result = z.strictObject({
	id,
	name: str,
	resource,
	before: bar,
	after: bar,
	previous: life,
	life,
	damage: n,
	lost: n,
	excess: n,
	recovered: n,
	parts: z.array(calc).optional(),
});
const event = z.strictObject({
	referenceText: str.optional(),
	latest: z
		.strictObject({
			eventId: id,
			reason: str,
			action: action.optional(),
			adjustment: adjustment.optional(),
		})
		.optional(),
	id: optionalId,
	sequence: n,
	round: n,
	at: time,
	kind: z.enum([
		"addParticipant",
		"withdraw",
		"selectTurn",
		"advance",
		"end",
		"reorder",
		"applyEffect",
		"removeEffect",
		"changeEffect",
		"resolveAction",
		"correctEvent",
		"sheet",
		"adjustResource",
		"heal",
		"deathResult",
	]),
	authorId: optionalId,
	author: str,
	correctedId: optionalId,
	reason: str,
	action: action.optional(),
	adjustment: adjustment.optional(),
	entry: unit.optional(),
	effects: z.array(effect).optional(),
	results: z.array(result),
	warnings: z.array(str),
	impact: z
		.array(
			z.strictObject({
				sequence: n,
				before: z.array(result).optional(),
				results: z.array(result),
			}),
		)
		.optional(),
	source: z.json().optional(),
});
export const historySchema = z.strictObject({
	items: z.array(event),
	nextCursor: str,
});
export const listSchema = z.strictObject({
	items: z.array(summary),
	nextCursor: str,
});
export const previewSchema = z.strictObject({
	event,
	key: str,
	revision: n,
	sheets: z.array(sheet),
});
export type Scene = z.infer<typeof sceneSchema>;
export type Unit = z.infer<typeof unit>;
export type CombatEvent = z.infer<typeof event>;
export type Action = z.infer<typeof action>;
export type Adjustment = z.infer<typeof adjustment>;

const entry = unit
	.pick({ name: true, referenceId: true, initiative: true, kind: true })
	.extend({ health: n.nullable() });
const startSchema = z.strictObject({ name: str, participants: z.array(entry) });
const correction = z.strictObject({ eventId: id, reason: str });
const intentSchema = z.discriminatedUnion("kind", [
	z.strictObject({ kind: z.literal("resolveAction"), payload: action }),
	z.strictObject({
		kind: z.enum(["adjustResource", "heal", "deathResult"]),
		payload: adjustment,
	}),
	z.strictObject({
		kind: z.literal("correctEvent"),
		payload: z.union([
			correction.extend({ action }),
			correction.extend({ adjustment }),
		]),
	}),
	z.strictObject({ kind: z.literal("addParticipant"), payload: entry }),
	z.strictObject({
		kind: z.enum(["withdraw", "selectTurn"]),
		payload: z.strictObject({ id }),
	}),
	z.strictObject({
		kind: z.literal("reorder"),
		payload: z.strictObject({ ids: id.array(), initiatives: n.array() }),
	}),
	z.strictObject({
		kind: z.enum(["advance", "end"]),
		payload: z.strictObject({}),
	}),
	z.strictObject({
		kind: z.enum(["applyEffect", "changeEffect", "removeEffect"]),
		payload: z.strictObject({
			id,
			effectId: id,
			duration: n.optional(),
			positive: bool.optional(),
		}),
	}),
]);
const commandSchema = z
	.strictObject({
		kind: str,
		payload: z.unknown(),
		expectedRevision: n,
		expectedSheets: sheet.array(),
		previewKey: str.optional(),
	})
	.transform(({ kind, payload, ...rest }, ctx) => {
		const parsed = intentSchema.safeParse({ kind, payload });
		if (!parsed.success) {
			ctx.addIssue({ code: "custom", message: "Comando inválido" });
			return z.NEVER;
		}
		return { ...parsed.data, ...rest };
	});
export const confirmationSchema = z.union([
	z.strictObject({ commandId: id, sceneId: id, command: commandSchema }),
	z.strictObject({ commandId: id, campaignId: id, start: startSchema }),
]);
export type Confirmation = z.infer<typeof confirmationSchema>;
export type Command = z.infer<typeof commandSchema>;
export type Entry = z.infer<typeof entry>;
export type Start = z.infer<typeof startSchema>;
export type Intent = z.infer<typeof intentSchema>;
export const combatSearch = z.object({
	sceneId: id.optional(),
	authorId: id.optional(),
	targetId: id.optional(),
});
