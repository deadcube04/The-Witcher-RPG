const artwork = import.meta.glob<string>("/src/assets/classes/*-480.webp", {
	eager: true,
	import: "default",
});
export function classArt(slug?: string): string | undefined {
	return artwork[`/src/assets/classes/${slug}-480.webp`];
}
export const captions = new Map([
	["combatente", "Enfrenta o perigo de frente com armas e treinamento tático."],
	[
		"especialista",
		"Usa técnica e investigação para encontrar saídas improváveis.",
	],
	["ocultista", "Conjura rituais e explora os segredos do Outro Lado."],
	[
		"sobrevivente",
		"Improvisa para sobreviver ao primeiro encontro com o horror.",
	],
]);
