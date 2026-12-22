// A mesa HTTPS só exibe mídia da própria origem ou do navegador.
// O endereço salvo na ficha continua disponível no notebook.
export function displayImage(src?: string | null) {
	const base =
		import.meta.env.VITE_MEDIA_PUBLIC_URL || "http://127.0.0.1:19000/rpg-media";
	for (const prefix of [base, "http://127.0.0.1:9000/rpg-media"]) {
		if (
			src?.startsWith(prefix + "/users/") ||
			src?.startsWith(prefix + "/bestiary/")
		)
			return "/api/v1/media/images/" + src.slice(prefix.length + 1);
	}
	if (!src || window.location.protocol !== "https:") return src;
	try {
		const url = new URL(src, window.location.href);
		return url.origin === window.location.origin || url.protocol === "data:"
			? src
			: undefined;
	} catch {
		return undefined;
	}
}
