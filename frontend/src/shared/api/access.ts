import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { account, session, sessionKey, current } from "@/shared/api/session";
export { client, current, type Account } from "@/shared/api/session";
import { request } from "@/shared/api/client";
import { imageUrlSchema } from "@/shared/contracts/media";

export function can(code: string) {
	return current()?.permissions[code] === true;
}
export function allowed(path: string) {
	if (
		path === "/" ||
		path === "/403" ||
		path === "/systems" ||
		path.startsWith("/settings")
	)
		return can("basic");
	if (path.startsWith("/admin")) return can("admin");
	if (path.startsWith("/campaigns"))
		return can(
			path.endsWith("/master")
				? "combat"
				: path.includes("/characters/")
					? "master"
					: "campaigns",
		);
	if (path.startsWith("/characters"))
		return can("sheets") || (path !== "/characters/new" && can("linked"));
	if (path.startsWith("/encyclopedia")) return can("encyclopedia");
	if (path.startsWith("/bestiary")) return can("bestiary");
	return false;
}
export const storageKeyFor = (key: string) =>
	`nexus:${current()?.id ?? "guest"}:${key}`;
export const sessionQuery = queryOptions({
	queryKey: sessionKey,
	retry: false,
	staleTime: 0,
	refetchOnWindowFocus: true,
	refetchInterval: 30000,
	queryFn: async ({ signal }) => {
		const response = await fetch("/api/v1/auth/session", {
			signal,
			cache: "no-store",
		});
		if (response.status === 401) {
			if (current()) location.replace("/login?error=expired");
			return null;
		}
		if (!response.ok) throw new Error("Serviço de acesso indisponível.");
		const next = session.parse(await response.json());
		const prior = current();
		if (
			prior &&
			(prior.id !== next.id ||
				JSON.stringify(prior.permissions) !== JSON.stringify(next.permissions))
		) {
			location.reload();
			return null;
		}
		return next;
	},
});
export const accounts = queryOptions({
	queryKey: ["admin", "users"],
	queryFn: ({ signal }) => request("/admin/users", account.array(), { signal }),
});
export const player = (id: string) =>
	queryOptions({
		queryKey: ["admin", "users", id],
		queryFn: ({ signal }) => request("/admin/users/" + id, account, { signal }),
	});
const feature = z.object({
	code: z.string(),
	name: z.string(),
	description: z.string(),
	routes: z.string(),
	configurable: z.boolean(),
	initial: z.boolean(),
	enabled: z.boolean(),
	requires: z.string(),
});
export type Feature = z.infer<typeof feature>;
export const permissions = queryOptions({
	queryKey: ["admin", "permissions"],
	queryFn: ({ signal }) =>
		request("/admin/permissions", feature.array(), { signal }),
});
export const savePermissions = (values: Record<string, boolean>) =>
	request("/admin/permissions/USER", z.undefined(), {
		method: "PUT",
		body: JSON.stringify(values),
	});
export const changeAccount = ({
	id,
	action,
	input,
}: {
	id?: string;
	action?: "reset-credential" | "revoke-sessions";
	input?: unknown;
}) =>
	request(
		"/admin/users" + (id ? "/" + id : "") + (action ? "/" + action : ""),
		z.object({ temporaryPassword: z.string() }),
		{ method: id && !action ? "PATCH" : "POST", body: JSON.stringify(input) },
	);
const summary = z.object({
	id: z.uuid(),
	owner: z.string(),
	ownerId: z.uuid(),
	name: z.string(),
	campaign: z.string(),
	system: z.string(),
	imageUrl: imageUrlSchema,
	updatedAt: z.string(),
});
export type Summary = z.infer<typeof summary>;
export const roster = (id: string, admin = false) =>
	queryOptions({
		queryKey: [admin ? "admin" : "campaigns", id, "roster"],
		queryFn: ({ signal }) =>
			request(
				(admin ? "/admin/users/" : "/campaigns/") + id + "/character-sheets",
				summary.array(),
				{ signal },
			),
	});
