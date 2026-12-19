import {
	elementVisuals,
	type BestiaryElementKey,
} from "@/features/bestiary/element-visuals";

export function BestiaryGalleryHeader({
	element,
}: {
	element: BestiaryElementKey | null;
}) {
	const visual = element ? elementVisuals[element] : null;
	return (
		<header className="mb-5 grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(14rem,0.6fr)] md:items-end">
			<div>
				<p className="sr-only">
					Ordem Paranormal / Bestiário
				</p>
				<h1 className="font-serif text-4xl font-semibold tracking-tight md:text-5xl">
					{visual ? `Ameaças de ${visual.name}` : "Bestiário"}
				</h1>
			</div>
			<p className="max-w-sm text-sm leading-7 text-(--muted)">
				{visual
					? `Explore as criaturas ligadas a ${visual.name}. Os filtros ajudam a refinar sua busca.`
					: "Consulte as fichas das ameaças de Ordem Paranormal."}
			</p>
		</header>
	);
}
