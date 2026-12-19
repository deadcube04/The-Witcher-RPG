// A mesa HTTPS só exibe mídia da própria origem ou do navegador.
// O endereço salvo na ficha continua disponível no notebook.
export function displayImage(src?: string | null) {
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
