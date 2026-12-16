import { motion, useIsPresent, useReducedMotion } from "motion/react";
import type { ReactNode, RefObject } from "react";
import { useLayoutEffect, useRef, useState } from "react";

export function EncyclopediaEntryPanel({
	id,
	name,
	regionRef,
	children,
}: {
	id: string;
	name: string;
	regionRef: RefObject<HTMLDivElement | null>;
	children: ReactNode;
}) {
	const present = useIsPresent();
	const reducedMotion = useReducedMotion();
	const contentRef = useRef<HTMLDivElement>(null);
	const [contentHeight, setContentHeight] = useState<number>();
	useLayoutEffect(() => {
		const content = contentRef.current;
		if (!content) return;
		const observer = new ResizeObserver(() => {
			setContentHeight(content.offsetHeight);
		});
		observer.observe(content);
		return () => observer.disconnect();
	}, []);
	const transition = {
		duration: reducedMotion ? 0 : 0.32,
		ease: [0.16, 1, 0.3, 1] as const,
	};
	return (
		<motion.div
			ref={regionRef}
			id={`encyclopedia-detail-${id}`}
			aria-hidden={!present}
			inert={!present}
			initial={reducedMotion ? false : { height: 0, opacity: 0 }}
			animate={{ height: contentHeight ?? "auto", opacity: 1 }}
			exit={{
				height: 0,
				opacity: 0,
				transition: { ...transition, duration: reducedMotion ? 0 : 0.22 },
			}}
			transition={transition}
			className="overflow-hidden"
		>
			<div
				ref={contentRef}
				role="region"
				aria-label={`Detalhes de ${name}`}
				className="border-t border-(--edge) p-5 sm:p-6"
			>
				{children}
			</div>
		</motion.div>
	);
}
