import { z } from "zod";
import { createQueryClient } from "@/app/providers/query-client";
export const account = z.object({
	id: z.uuid(),
	name: z.string(),
	username: z.string(),
	role: z.enum(["ADMIN", "USER"]),
	email: z.string(),
	status: z.enum(["ACTIVE", "SUSPENDED", "INACTIVE"]),
	lastLogin: z.string().nullable(),
});
export type Account = z.infer<typeof account>;
export const session = account.extend({
	permissions: z.record(z.string(), z.boolean()),
});
export const client = createQueryClient();
export const sessionKey = ["auth", "session"] as const;
export const current = () =>
	client.getQueryData<z.infer<typeof session>>(sessionKey);
