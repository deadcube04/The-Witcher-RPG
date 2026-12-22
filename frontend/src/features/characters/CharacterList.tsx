import { can } from "@/shared/api/access";
import { systemArt } from "@/shared/lib/system-art";
import { Portrait } from "@/components/media/RpgImage";
import { Link } from "@tanstack/react-router";
import { PiArrowRightThin, PiPencilSimpleThin } from "react-icons/pi";
import {
	ArchiveEyebrow,
	ArrowMark,
	MediaFrame,
} from "@/components/layout/ArchiveSurface";
import { RpgEmptyState } from "@/components/feedback/RemoteState";
import type { CharacterSheet } from "@/shared/contracts/character-sheet";
import type { RpgSystem } from "@/shared/contracts/rpg-system";
import { CharacterDeleteAction } from "@/features/characters/CharacterDeleteAction";

export function CharacterList({
	characters,
	systems,
}: {
	characters: CharacterSheet[];
	systems: RpgSystem[];
}) {
	if (!characters.length)
		return (
			<RpgEmptyState title="Nenhuma ficha encontrada">
				<p>Ajuste os filtros ou dê vida a um novo personagem.</p>
				{can("sheets") && (
					<Link to="/characters/new" className="underline">
						Criar ficha
					</Link>
				)}
			</RpgEmptyState>
		);
	const [featured, ...remaining] = [...characters].sort((a, b) =>
		b.updatedAt.localeCompare(a.updatedAt),
	);
	const featuredSystem = systems.find((item) => item.id === featured.systemId);
	return (
		<div
			className={
				remaining.length
					? "grid items-start gap-5 @min-[48rem]:grid-cols-2"
					: ""
			}
		>
			<MediaFrame src={systemArt(featuredSystem?.slug)} alt="">
				<div className="flex flex-wrap items-center gap-5 p-5 text-white lg:p-8">
					<Portrait
						name={featured.name}
						src={featured.imageUrl}
						className="size-20 rounded-full text-4xl"
					/>
					<div className="min-w-0 basis-60 grow">
						<ArchiveEyebrow>{featuredSystem?.name}</ArchiveEyebrow>
						<h2 className="mt-2 font-serif text-4xl leading-tight tracking-tight">
							{featured.name}
						</h2>
						<p className="line-clamp-2 max-w-lg text-sm text-white/85">
							{featured.description ||
								featured.background ||
								(featured.campaignId ? "Em campanha" : "Sem campanha")}
						</p>
						<ResourceSummary sheet={featured} />
						<Link
							to={`/characters/${featured.id}`}
							className="mt-5 inline-flex min-h-11 items-center gap-4 rounded-lg bg-(--accent) px-5 font-semibold text-(--on-accent)"
						>
							Abrir ficha
							<ArrowMark />
						</Link>
					</div>
				</div>
			</MediaFrame>
			{remaining.length > 0 && (
				<section className="overflow-hidden rounded-xl border border-(--edge)/60 bg-(--surface)">
					<div className="border-b border-(--edge)/60 px-5 py-4">
						<ArchiveEyebrow>Índice de personagens</ArchiveEyebrow>
					</div>
					<ul className="divide-y divide-(--edge)/60">
						{remaining.map((sheet, index) => (
							<li
								key={sheet.id}
								className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3 hover:bg-(--surface-raised) sm:grid-cols-[3rem_minmax(0,1fr)_auto] sm:items-center"
							>
								<span className="hidden font-mono text-xs text-(--muted) sm:block">
									{String(index + 2).padStart(2, "0")}
								</span>
								<Link
									to={`/characters/${sheet.id}`}
									className="min-w-0 focus-visible:outline-2"
								>
									<span className="block truncate text-lg group-hover:text-(--accent)">
										{sheet.name}
									</span>
									<span className="mt-1 block font-mono text-[10px] uppercase tracking-wider text-(--muted)">
										{systems.find((item) => item.id === sheet.systemId)?.name} ·{" "}
										{sheet.campaignId ? "Em campanha" : "Standalone"}
									</span>
								</Link>
								<div className="flex items-center gap-2">
									<Link
										to={`/characters/${sheet.id}/edit`}
										aria-label={`Editar ${sheet.name}`}
										className="grid size-11 place-items-center rounded-full border border-(--edge)"
									>
										<PiPencilSimpleThin />
									</Link>
									{!sheet.campaignId && (
										<CharacterDeleteAction character={sheet} />
									)}
									<PiArrowRightThin
										aria-hidden="true"
										className="hidden sm:block"
									/>
								</div>
							</li>
						))}
					</ul>
				</section>
			)}
		</div>
	);
}

function ResourceSummary({ sheet }: { sheet: CharacterSheet }) {
	if (sheet.systemData.kind !== "ordem-paranormal") return null;
	const { health, determination, effort, sanity } = sheet.systemData.resources;
	const fields = determination
		? ([
				["Vida", health],
				["Determinação", determination],
			] as const)
		: ([
				["Vida", health],
				["Esforço", effort],
				["Sanidade", sanity],
			] as const);
	return (
		<dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
			{fields.map(([label, value]) => (
				<div key={label}>
					<dt className="text-xs text-white/85">{label}</dt>
					<dd className="text-lg font-semibold tabular-nums">
						{value.current}/{value.maximum}
						{label !== "Vida" && value.temporary > 0 && (
							<span className="ml-1 text-sm">(+{value.temporary})</span>
						)}
					</dd>
				</div>
			))}
		</dl>
	);
}
