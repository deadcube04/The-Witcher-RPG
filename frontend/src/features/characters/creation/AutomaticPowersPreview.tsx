import type { AssistedCreation } from "@/features/characters/creation/model";

export function AutomaticPowersPreview({
	powers,
}: {
	powers: AssistedCreation["automaticPowers"];
}) {
	if (!powers.length) return null;
	return (
		<section className="space-y-2 border border-(--edge) bg-(--surface) p-3" aria-label="Poderes automáticos">
			<h3 className="font-serif text-xl font-semibold">Habilidades e poderes automáticos</h3>
			<p className="text-sm text-(--muted)">
				Concedidos pela classe ou trilha ao criar a ficha. Não consomem escolhas nem precisam ser selecionados.
			</p>
			{powers.map((power) => (
				<details key={power.id} className="border-t border-(--edge) pt-2">
					<summary className="cursor-pointer py-1 text-sm">
						<strong>{power.name}</strong>{" "}
						<span className="text-xs text-(--accent)">Automático · Progressão {power.milestone}</span>
					</summary>
					<p className="whitespace-pre-wrap text-sm leading-6">{power.detail}</p>
				</details>
			))}
		</section>
	);
}
