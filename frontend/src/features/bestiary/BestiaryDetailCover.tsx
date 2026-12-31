import { RpgTermHelp } from "@/components/primitives/RpgTermHelp";
import { BestiaryPortrait } from "@/features/bestiary/BestiaryPortrait";
import {
	elementVisuals,
	type BestiaryElementKey,
} from "@/features/bestiary/element-visuals";
import type { BestiaryThreat } from "@/shared/contracts/bestiary";

export function BestiaryDetailCover({
	threat,
	element,
}: {
	threat: BestiaryThreat;
	element: BestiaryElementKey | null;
}) {
	const visual = element ? elementVisuals[element] : null;
	return (
		<header className="relative isolate grid items-center gap-5 border border-(--edge) bg-(--surface) p-3 shadow-[0_12px_30px_#0002] before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] before:bg-cover before:bg-center before:opacity-45 before:mix-blend-luminosity [[data-archive-element]_&]:before:mix-blend-soft-light [[data-theme=neutral]_&]:before:opacity-20 [[data-theme=neutral]_&]:before:mix-blend-soft-light [[data-color-mode=light]_&]:before:bg-[url('/textures/archive-grain.svg')] [[data-color-mode=light]_&]:before:opacity-10 [[data-color-mode=light]_&]:before:mix-blend-soft-light sm:p-5 @min-[44rem]:grid-cols-[minmax(16rem,0.8fr)_minmax(0,1.2fr)] @min-[62rem]:gap-9">
			<div className="relative overflow-hidden border-[6px] border-(--edge) [border-image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))_40_stretch] bg-[#151413]">
				<BestiaryPortrait
					src={threat.imageUrl}
					name={threat.name}
					element={element}
					priority
					archive
					className="h-56 w-full sm:h-72 @min-[44rem]:h-[19rem] @min-[62rem]:h-[23rem]"
				/>
			</div>
			<div className="min-w-0 px-2 py-4 sm:px-3">
				<p className="inline-block border-y border-(--edge) px-1 py-1 font-mono text-xs font-semibold uppercase tracking-wider text-(--accent)">
					{visual?.name ?? "Ameaça"}
					{threat.group ? ` / ${threat.group}` : ""}
				</p>
				<h1 className="mt-4 font-serif text-[clamp(2.7rem,5.2cqw,5.6rem)] font-semibold leading-[0.98] tracking-tight text-(--ink) wrap-anywhere">
					{threat.name}
				</h1>
				<div className="mt-6 grid grid-cols-[minmax(4rem,0.55fr)_minmax(0,1fr)_minmax(0,1fr)] items-stretch gap-0 border-y border-(--edge) [&>div]:min-w-0 [&>div]:px-2 [&>div]:py-3 [&>div+div]:border-l [&>div+div]:border-(--edge)/55 sm:[&>div]:px-3">
					<div>
						<div className="flex items-center gap-1.5">
							<span className="font-mono text-[11px] font-medium uppercase tracking-wider text-(--muted)">
								VD
							</span>
							<RpgTermHelp
								term="VD"
								explanation="Valor de Desafio: indica a gravidade prevista de um confronto."
							/>
						</div>
						<p className="mt-1 font-serif text-4xl font-semibold leading-none tabular-nums">
							{threat.challengeValue ?? "—"}
						</p>
					</div>
					<div>
						<p className="font-mono text-[11px] font-medium uppercase tracking-wider text-(--muted)">
							Tipo
						</p>
						<p className="mt-1 wrap-anywhere font-serif text-lg font-semibold leading-tight sm:text-xl">
							{threat.beingType ?? "Não identificado"}
						</p>
					</div>
					<div>
						<p className="font-mono text-[11px] font-medium uppercase tracking-wider text-(--muted)">
							Elemento
						</p>
						<p className="mt-1 wrap-anywhere font-serif text-lg font-semibold leading-tight sm:text-xl">
							{threat.elements.map((item) => item.name).join(" / ") ||
								"Não registrado"}
						</p>
					</div>
				</div>
			</div>
		</header>
	);
}
