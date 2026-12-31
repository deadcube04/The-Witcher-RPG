import { ArchiveImage } from "@/components/media/ArchiveImage";
import { archiveArt } from "@/shared/lib/system-art";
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
		<header className="relative isolate mb-2 overflow-hidden border-b-2 border-(--edge) py-3 sm:py-4">
			<ArchiveImage
				src={visual?.art ?? "/textures/nexus-archive-header.webp"}
				onError={(event) => {
					if (!event.currentTarget.src.endsWith(archiveArt.ordem))
						event.currentTarget.src = archiveArt.ordem;
				}}
				alt=""
				aria-hidden="true"
				className="absolute inset-y-0 right-0 -z-20 h-full w-3/5 object-cover object-[right_35%] opacity-95"
			/>
			<span
				aria-hidden="true"
				className="absolute inset-0 -z-10 bg-linear-to-r from-(--canvas) from-30% via-(--canvas)/75 via-50% to-transparent"
			/>
			<div className="border-l-4 border-(--accent) pl-4">
				<p className="mb-2 font-mono text-xs uppercase tracking-[0.16em] text-(--muted)">
					Ordem Paranormal / Bestiário
				</p>
				<h1 className="font-serif text-4xl font-semibold leading-none tracking-tight md:text-[3.75rem]">
					{visual ? `Ameaças de ${visual.name}` : "Bestiário"}
				</h1>
				<p className="mt-1 max-w-xl font-serif text-xl leading-tight text-(--ink)">
					{visual
						? `Explore as criaturas ligadas a ${visual.name}. Os filtros ajudam a refinar sua busca.`
						: "Consulte as fichas das ameaças de Ordem Paranormal."}
				</p>
			</div>
		</header>
	);
}
