import { current } from "@/shared/api/session";
import type { ZodType } from "zod";
import { apiErrorSchema, type ErrorCode } from "@/shared/contracts/api-error";

const messages: Record<ErrorCode, string> = {
	INVALID_REQUEST: "Confira os campos informados.",
	ASSISTED_CREATION_SKILLS_INVALID: "Confira a quantidade de perícias treinadas, as concessões obrigatórias e os grupos de escolha.",
	USER_NOT_FOUND: "Perfil não encontrado.",
	COMBAT_NOT_FOUND: "Combate não encontrado.",
	CAMPAIGN_NOT_FOUND: "Campanha não encontrada.",
	CAMPAIGN_OPTION_UNAVAILABLE:
		"A ficha precisa seguir as classes, origens e regras obrigatórias da campanha.",
	CHARACTER_NOT_FOUND: "Ficha não encontrada.",
	RPG_SYSTEM_NOT_FOUND: "Sistema não encontrado.",
	SYSTEM_MISMATCH: "A ficha e a campanha precisam usar o mesmo sistema.",
	CONTENT_NOT_FOUND: "Este conteúdo não está mais disponível.",
	CONTENT_IN_USE: "Este conteúdo ainda está em uso por uma ou mais fichas.",
	CONTENT_ALREADY_ADDED: "Este conteúdo já foi adicionado à ficha.",
	CONFLICT: "Esta alteração conflita com os dados existentes.",
	INTERNAL_ERROR: "Não foi possível concluir a operação.",
	FORBIDDEN: "Você não tem permissão para acessar esta área.",
	ERROR_LOG_NOT_FOUND: "Este registro de erro não está mais disponível.",
};
export class ApiError extends Error {
	readonly code: ErrorCode;
	constructor(code: ErrorCode) {
		super(messages[code]);
		this.name = "ApiError";
		this.code = code;
	}
}
export function apiURL(path: string) {
	return new URL("/api/v1" + path, window.location.origin);
}
export async function request<T>(
	path: string,
	schema: ZodType<T>,
	init: RequestInit = {},
): Promise<T> {
	const response = await fetch(apiURL(path), {
		...init,
		credentials: "same-origin",
		headers: {
			"X-Nexus": "1",
			"X-Nexus-User": current()?.id ?? "",
			Accept: "application/json",
			...(init.body && !(init.body instanceof FormData)
				? { "Content-Type": "application/json" }
				: {}),
			...init.headers,
		},
	});
	if (response.status === 401) window.location.replace("/login?error=expired");
	if (response.status === 403 && location.pathname !== "/403")
		window.location.replace("/403");
	const payload: unknown =
		response.status === 204
			? undefined
			: await response.json().catch(() => undefined);
	if (!response.ok) {
		const parsed = apiErrorSchema.safeParse(payload);
		throw new ApiError(
			parsed.success ? parsed.data.error.code : "INTERNAL_ERROR",
		);
	}
	const parsed = schema.safeParse(payload);
	if (!parsed.success) throw new Error("Resposta inválida. Tente novamente.");
	return parsed.data;
}
