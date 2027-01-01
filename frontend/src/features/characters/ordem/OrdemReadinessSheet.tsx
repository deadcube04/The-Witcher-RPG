import type { ReactNode } from "react";
import { useReadinessScroll } from "@/features/characters/ordem/useReadinessScroll";

type Props = {
	identity: ReactNode;
	summary: ReactNode;
	status: ReactNode;
	readiness: ReactNode;
	panels: ReactNode;
	editingLocked?: boolean;
};

const frame =
	"relative isolate min-w-0 border border-(--edge) bg-(--surface)/95 before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] before:bg-size-[100%_100%] before:bg-center before:opacity-25 before:mix-blend-soft-light";

export function OrdemReadinessSheet({
	identity,
	summary,
	status,
	readiness,
	panels,
	editingLocked = false,
}: Props) {
	const viewport = useReadinessScroll();
	return (
		<div
			ref={viewport}
			role="region"
			aria-label="Ficha de agente"
			tabIndex={0}
			className="min-w-0 focus-visible:outline-2 focus-visible:outline-(--accent) [@media(min-width:1024px)_and_(min-height:700px)]:min-h-0 [@media(min-width:1024px)_and_(min-height:700px)]:flex-1 [@media(min-width:1024px)_and_(min-height:700px)]:overflow-y-auto [@media(min-width:1024px)_and_(min-height:700px)]:overscroll-contain [@media(min-width:1024px)_and_(min-height:700px)]:[scrollbar-gutter:stable]"
		>
			<section
				aria-label="Identificação e resumo"
				className={`${frame} mb-2 grid min-w-0 items-center gap-x-3 gap-y-1 px-3 py-2 @min-[26rem]:grid-cols-[minmax(0,1fr)_auto] @min-[62rem]:grid-cols-[minmax(12rem,1.1fr)_minmax(0,3.5fr)_auto]`}
			>
				<div className="contents" inert={editingLocked}>{identity}</div>
				<div inert={editingLocked} className="min-w-0 @min-[26rem]:col-span-2 @min-[62rem]:col-span-1 @min-[62rem]:border-l @min-[62rem]:border-(--edge)/65 @min-[62rem]:pl-3">
					{summary}
				</div>
				<div className="flex min-w-0 flex-wrap items-center justify-end gap-1 @min-[26rem]:row-start-1 @min-[26rem]:col-start-2 @min-[62rem]:col-start-3 @min-[62rem]:border-l @min-[62rem]:border-(--edge)/65 @min-[62rem]:pl-3">
					{status}
				</div>
			</section>
			<div inert={editingLocked} className="flex min-w-0 flex-col gap-2 [@media(min-width:1024px)_and_(min-height:700px)]:h-full [@media(min-width:1024px)_and_(min-height:700px)]:min-h-0 [@media(min-width:1024px)_and_(min-height:700px)]:overflow-hidden">
				<section
					aria-label="Prontidão"
					className={`${frame} shrink-0 px-3 py-2`}
				>
					{readiness}
				</section>
				{panels}
			</div>
		</div>
	);
}
