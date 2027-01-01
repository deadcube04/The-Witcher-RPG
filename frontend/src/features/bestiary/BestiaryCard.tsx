import { storageKeyFor } from "@/shared/api/access";
import { motion, useReducedMotion } from "motion/react";
import { Link } from "@tanstack/react-router";
import { PiArrowUpRightThin } from "react-icons/pi";
import { BestiaryPortrait } from "@/features/bestiary/BestiaryPortrait";
import {
	elementVisuals,
	primaryElementKey,
} from "@/features/bestiary/element-visuals";
import type {
	BestiarySummary,
	BestiaryFilters,
} from "@/shared/contracts/bestiary";

export function BestiaryCard({
	threat,
	filters,
}: {
	threat: BestiarySummary;
	filters: BestiaryFilters;
}) {
	const reduced = useReducedMotion();
	const element = primaryElementKey(threat.elements);
	const visual = element ? elementVisuals[element] : null;
	const search = {
		q: filters.q ?? "",
		elementId: filters.elementId ?? "",
		sourceId: filters.sourceId ?? "",
		beingTypeId: filters.beingTypeId ?? "",
		sizeId: filters.sizeId ?? "",
		vdMin: filters.vdMin ?? "",
		vdMax: filters.vdMax ?? "",
		sort: filters.sort ?? "name",
	};
	return (
		<Link
			to="/bestiary/$threatId"
			params={{ threatId: threat.id }}
			search={(previous: Record<string, unknown>) => ({
				...previous,
				...search,
			})}
			onClick={() => {
				const scrollContainer =
					document.querySelector<HTMLElement>("[data-theme]");
				if (scrollContainer)
					sessionStorage.setItem(
						storageKeyFor(`nexus:bestiary:scroll:${window.location.search}`),
						String(scrollContainer.scrollTop),
					);
			}}
			className="group block h-full rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--accent)"
		>
			<motion.article
				whileHover={reduced ? undefined : { y: -4 }}
				whileTap={reduced ? undefined : { scale: 0.99 }}
				transition={{ duration: reduced ? 0 : 0.32, ease: [0.32, 0.72, 0, 1] }}
				className={`relative isolate flex h-full flex-col overflow-hidden rounded-sm border border-(--edge)/70 bg-(--surface) before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] before:bg-cover before:bg-center before:opacity-60 before:mix-blend-luminosity [[data-archive-element]_&]:before:mix-blend-soft-light [[data-theme=neutral]_&]:before:opacity-20 [[data-theme=neutral]_&]:before:mix-blend-soft-light [[data-color-mode=light]_&]:before:bg-[url('/textures/archive-grain.svg')] [[data-color-mode=light]_&]:before:opacity-10 [[data-color-mode=light]_&]:before:mix-blend-soft-light group-hover:border-(--accent) ${visual?.classes ?? ""}`}
			>
				<div className="overflow-hidden border-b border-(--edge) bg-[#151413]">
					<BestiaryPortrait
						src={threat.imageUrl}
						name={threat.name}
						archive
						element={element}
						className="h-44 w-full sm:h-48"
					/>
				</div>
				<div className="flex flex-1 flex-col px-3 py-2">
					<div className="flex items-start justify-between gap-4">
						<div className="min-w-0">
							<h3 className="font-serif text-[1.8rem] font-semibold leading-[1.05] tracking-tight text-(--ink)">
								{threat.name}
							</h3>
							<p className="mt-1.5 inline-flex bg-[color:color-mix(in_srgb,var(--element,var(--ink))_75%,#241e17)] [[data-color-mode=light]_&]:bg-[color:color-mix(in_srgb,var(--element,#d5c1a1)_75%,#241e17)] px-3 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-[#171311]">
								{visual?.name ?? "Sem elemento"}
							</p>
						</div>
						<div className="shrink-0 border-l border-(--edge) pl-3 text-right">
							<span className="block text-[11px] text-(--muted)">VD</span>
							<span className="mt-1 block font-serif text-4xl font-semibold leading-none tabular-nums">
								{threat.challengeValue ?? "—"}
							</span>
						</div>
					</div>
					{threat.description && (
						<p className="mt-1 line-clamp-1 font-serif text-sm leading-5 text-(--muted)">
							{threat.description}
						</p>
					)}
					<div className="mt-auto flex items-center justify-between gap-3 pt-1">
						<p className="text-xs text-(--muted)">
							{threat.sourceName && (
								<span className="block">{threat.sourceName}</span>
							)}
							{threat.beingType ?? "Tipo não identificado"}
							{threat.size ? ` · ${threat.size}` : ""}
						</p>
						<span
							aria-hidden="true"
							className="grid size-6 shrink-0 place-items-center text-(--accent)"
						>
							<PiArrowUpRightThin className="text-lg" />
						</span>
					</div>
				</div>
			</motion.article>
		</Link>
	);
}
