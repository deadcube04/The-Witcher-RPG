import { useLayoutEffect, useRef } from "react";
import { PiCaretRightThin } from "react-icons/pi";
import { encyclopediaAttributes } from "@/components/encyclopedia/attributes";
import type { EncyclopediaSummary } from "@/shared/contracts/encyclopedia";

export function EncyclopediaEntry({
	entry,
	expanded,
	onToggle,
	onRemovedFocus,
}: {
	entry: EncyclopediaSummary;
	expanded: boolean;
	onToggle: () => void;
	onRemovedFocus: () => void;
}) {
	const row = useRef<HTMLElement>(null);
	const attributes = encyclopediaAttributes(entry);
	const preview =
		entry.attributes.category === "elements"
			? entry.attributes.guidePhrase
			: entry.summary;
	useLayoutEffect(() => {
		const node = row.current;
		return () => {
			if (node?.contains(document.activeElement)) onRemovedFocus();
		};
	}, [onRemovedFocus]);
	return (
		<article
			ref={row}
			className={`relative isolate min-w-0 border border-l-4 bg-(--surface) before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] before:bg-cover before:bg-center before:opacity-65 before:mix-blend-luminosity [[data-archive-element]_&]:before:mix-blend-soft-light [[data-theme=neutral]_&]:before:opacity-20 [[data-theme=neutral]_&]:before:mix-blend-soft-light [[data-color-mode=light]_&]:before:bg-[url('/textures/archive-grain.svg')] [[data-color-mode=light]_&]:before:opacity-10 [[data-color-mode=light]_&]:before:mix-blend-soft-light ${expanded ? "border-(--accent)/80 border-l-(--accent) bg-[color:color-mix(in_srgb,var(--surface)_72%,var(--accent))]" : "border-(--edge)/70 border-l-(--edge)/70 hover:border-(--accent)"}`}
		>
			<button
				id={`encyclopedia-entry-${entry.id}`}
				type="button"
				aria-expanded={expanded}
				aria-controls={`encyclopedia-detail-${entry.id}`}
				aria-label={`${expanded ? "Recolher detalhes" : "Ver detalhes"} de ${entry.name}`}
				onClick={onToggle}
				className="flex h-full min-h-28 w-full flex-col gap-1.5 px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-(--accent)"
			>
				<span className="flex items-start justify-between gap-3">
					<span className="font-serif text-[1.85rem] font-semibold leading-none wrap-anywhere">
						{entry.name}
					</span>
					<PiCaretRightThin
						aria-hidden="true"
						className={`mt-1 size-5 shrink-0 text-(--accent) ${expanded ? "rotate-90" : ""}`}
					/>
				</span>
				{attributes.length > 0 && (
					<span className="flex flex-wrap gap-x-2 gap-y-1 border-y border-(--edge)/80 py-1.5 text-sm">
						{attributes.map(([label, value]) => (
							<span key={label} className="min-w-0">
								<span className="mr-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-(--muted)">
									{label}
								</span>
								<span className="font-medium wrap-anywhere">{value}</span>
							</span>
						))}
					</span>
				)}
				{preview && (
					<span
						className={`font-serif text-base leading-tight italic text-(--ink) wrap-anywhere ${entry.category === "elements" ? "whitespace-pre-wrap" : "line-clamp-2"}`}
					>
						{preview}
					</span>
				)}
			</button>
		</article>
	);
}
