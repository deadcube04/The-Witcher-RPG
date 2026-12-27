import { Button } from "antd";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef } from "react";
import { encyclopediaAttributes } from "@/components/encyclopedia/attributes";
import { EncyclopediaEntryPanel } from "@/components/encyclopedia/EncyclopediaEntryPanel";
import type { EncyclopediaSummary } from "@/shared/contracts/encyclopedia";
import type { ReactNode } from "react";
export function EncyclopediaEntry({
	entry,
	expanded,
	onToggle,
	children,
	onRemovedFocus,
}: {
	entry: EncyclopediaSummary;
	expanded: boolean;
	onToggle: () => void;
	children: ReactNode;
	onRemovedFocus: () => void;
}) {
	const button = useRef<HTMLButtonElement>(null);
	const region = useRef<HTMLDivElement>(null);
	const row = useRef<HTMLElement>(null);
	const attributes = encyclopediaAttributes(entry);
	const preview =
		entry.attributes.category === "elements"
			? entry.attributes.guidePhrase
			: entry.summary;
	const reducedMotion = useReducedMotion();
	const transition = {
		duration: reducedMotion ? 0 : 0.32,
		ease: [0.16, 1, 0.3, 1] as const,
	};
	useLayoutEffect(() => {
		const node = row.current;
		return () => {
			if (node?.contains(document.activeElement)) onRemovedFocus();
		};
	}, [onRemovedFocus]);
	return (
		<motion.article
			ref={row}
			layout={!reducedMotion}
			transition={transition}
			className={`min-w-0 overflow-hidden rounded-2xl border bg-(--surface) ${expanded ? "col-span-full border-(--accent)" : "border-(--edge) hover:border-(--accent)"}`}
		>
			<motion.div
				layout={reducedMotion ? false : "position"}
				transition={transition}
				className={expanded ? "min-w-0" : "h-full min-w-0"}
			>
				<Button
					ref={button}
					type="text"
					aria-expanded={expanded}
					aria-controls={`encyclopedia-detail-${entry.id}`}
					aria-label={`${expanded ? "Recolher detalhes" : "Ver detalhes"} de ${entry.name}`}
					onClick={() => {
						if (expanded && region.current?.contains(document.activeElement))
							button.current?.focus();
						onToggle();
					}}
					className={`flex! w-full! flex-col! items-stretch! justify-start! gap-4! rounded-2xl! border-0! bg-transparent! p-5! text-left! whitespace-normal! text-(--ink)! shadow-none! hover:bg-(--surface-raised)! focus-visible:outline-2! focus-visible:outline-offset-[-4px]! focus-visible:outline-(--accent)! sm:p-6! [&>span]:w-full ${expanded ? "h-auto!" : "h-full! min-h-64!"}`}
				>
					<span className="flex items-start justify-between gap-4">
						<span className="break-words font-serif text-2xl leading-tight [overflow-wrap:anywhere]">
							{entry.name}
						</span>
						<motion.svg
							aria-hidden="true"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="1.5"
							initial={false}
							animate={{ rotate: expanded ? -90 : 0 }}
							transition={transition}
							className="mt-1 size-5 shrink-0 text-(--accent)"
						>
							<path d="m9 5 7 7-7 7" />
						</motion.svg>
					</span>
					{attributes.length > 0 && (
						<span className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:max-w-2xl">
							{attributes.map(([label, value]) => (
								<span key={label} className="min-w-0">
									<span className="block text-xs font-normal text-(--muted)">
										{label}
									</span>
									<span className="mt-1 block break-words font-medium [overflow-wrap:anywhere]">
										{value}
									</span>
								</span>
							))}
						</span>
					)}
					{preview && (entry.category !== "elements" || !expanded) && (
						<span
							className={`max-w-[75ch] break-words text-sm leading-6 font-normal text-(--muted) [overflow-wrap:anywhere] ${entry.category === "elements" ? "whitespace-pre-wrap" : "line-clamp-2"}`}
						>
							{preview}
						</span>
					)}
					<span className="mt-auto block pt-2 text-xs font-semibold text-(--accent)">
						{expanded ? "Recolher detalhes" : "Explorar detalhes"}
					</span>
				</Button>
			</motion.div>
			<AnimatePresence initial={false}>
				{expanded && (
					<EncyclopediaEntryPanel
						key={entry.id}
						regionRef={region}
						id={entry.id}
						name={entry.name}
					>
						{children}
					</EncyclopediaEntryPanel>
				)}
			</AnimatePresence>
		</motion.article>
	);
}
