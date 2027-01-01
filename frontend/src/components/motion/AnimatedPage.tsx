import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

export function AnimatedPage({
	children,
	duration = 0.2,
	offset = 8,
	contained = false,
}: {
	children: ReactNode;
	duration?: number;
	offset?: number;
	contained?: boolean;
}) {
	const reduced = useReducedMotion();
	return (
		<motion.div
			className={
				contained
					? "[@media(min-width:1024px)_and_(min-height:700px)]:flex [@media(min-width:1024px)_and_(min-height:700px)]:min-h-0 [@media(min-width:1024px)_and_(min-height:700px)]:flex-1 [@media(min-width:1024px)_and_(min-height:700px)]:flex-col [@media(min-width:1024px)_and_(min-height:700px)]:overflow-hidden"
					: undefined
			}
			initial={reduced ? false : { opacity: 0.7, x: Math.min(offset, 12) }}
			animate={{ opacity: 1, x: 0 }}
			exit={reduced ? undefined : { opacity: 0 }}
			transition={{
				duration: reduced ? 0 : Math.min(duration, 0.26),
				ease: [0.32, 0.72, 0, 1],
			}}
		>
			{children}
		</motion.div>
	);
}
export function AnimatedResult({
	children,
	resultKey,
}: {
	children: ReactNode;
	resultKey: number;
}) {
	const reduced = useReducedMotion();
	return (
		<motion.div
			key={resultKey}
			initial={reduced ? false : { scale: 0.92, opacity: 0 }}
			animate={{ scale: 1, opacity: 1 }}
			transition={{ duration: reduced ? 0 : 0.2 }}
		>
			{children}
		</motion.div>
	);
}
