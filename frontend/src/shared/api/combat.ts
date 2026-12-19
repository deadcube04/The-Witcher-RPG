import { request } from "@/shared/api/client";
import {
	activeSchema,
	definition,
	historySchema,
	listSchema,
	previewSchema,
	responseSchema,
	sceneSchema,
	type Confirmation,
	type Command,
} from "@/shared/contracts/combat";
const post = (value: object) => ({
	method: "POST",
	body: JSON.stringify(value),
});
export const combatApi = {
	active: (signal: AbortSignal) =>
		request("/combats/active", activeSchema, { signal }),
	get: (id: string, signal: AbortSignal) =>
		request(`/combats/${id}`, sceneSchema, { signal }),
	list: (id: string, cursor: string, signal: AbortSignal) =>
		request(
			`/campaigns/${id}/combats?cursor=${encodeURIComponent(cursor)}`,
			listSchema,
			{ signal },
		),
	effects: (id: string, signal: AbortSignal) =>
		request(`/combats/${id}/effects`, definition.array(), { signal }),
	history: (id: string, params: URLSearchParams, signal: AbortSignal) =>
		request(`/combats/${id}/events?${params}`, historySchema, { signal }),
	preview: (id: string, command: Command, signal: AbortSignal) =>
		request(`/combats/${id}/preview`, previewSchema, {
			...post(command),
			signal,
		}),
	confirm: (v: Confirmation) =>
		"start" in v
			? request(
					`/campaigns/${v.campaignId}/combats`,
					responseSchema,
					post({ ...v.start, commandId: v.commandId }),
				)
			: request(
					`/combats/${v.sceneId}/commands`,
					responseSchema,
					post({ ...v.command, commandId: v.commandId }),
				),
};
