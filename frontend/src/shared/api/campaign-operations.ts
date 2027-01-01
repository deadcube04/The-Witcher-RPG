import { request } from "@/shared/api/client";
import {
	operationsSchema,
	operationInputSchema,
	operationSchema,
	type OperationInput,
} from "@/shared/contracts/campaign-operations";

const path = (campaignId: string) =>
	`/campaigns/${encodeURIComponent(campaignId)}/operations`;

export const operationsApi = {
	list: (campaignId: string, signal?: AbortSignal) =>
		request(path(campaignId), operationsSchema, { signal }),
	save: (campaignId: string, input: OperationInput, recordId?: string) =>
		request(
			path(campaignId) + (recordId ? `/${encodeURIComponent(recordId)}` : ""),
			operationSchema,
			{
				method: recordId ? "PATCH" : "POST",
				body: JSON.stringify(operationInputSchema.parse(input)),
			},
		),
};
