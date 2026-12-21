import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import fallback from "@/assets/archive/ordem-field.webp";
import type { EncyclopediaSummary } from "@/shared/contracts/encyclopedia";

const artwork = import.meta.glob<string>("/src/assets/classes/*.webp", {
	eager: true,
	import: "default",
});
export function ClassPortrait({
	entry,
	muted = false,
	detail = false,
}: {
	entry: EncyclopediaSummary;
	muted?: boolean;
	detail?: boolean;
}) {
	const slug =
		entry.attributes.category === "classes" ? entry.attributes.slug : "";
	const [failed, setFailed] = useState(false);
	const reduced = useReducedMotion();
	const base = "/src/assets/classes/" + slug;
	const small = artwork[base + "-480.webp"];
	const large = artwork[base + "-880.webp"];
	return (
		<motion.div
			className="absolute inset-0 overflow-hidden rounded-xl bg-[#101112]"
			layoutId={reduced ? undefined : "portrait-" + entry.id}
			transition={{ layout: { duration: 0.42, ease: [0.22, 1, 0.36, 1] } }}
		>
			<motion.img
				alt=""
				src={failed ? fallback : (large ?? fallback)}
				srcSet={
					!failed && small && large
						? small + " 480w, " + large + " 880w"
						: undefined
				}
				sizes={
					detail
						? "(max-width: 768px) 100vw, 480px"
						: "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 32vw"
				}
				onError={() => setFailed(true)}
				className="size-full object-cover object-[50%_17%]"
				initial={false}
				animate={{
					filter: muted
						? "grayscale(1) brightness(0.62)"
						: "grayscale(0) brightness(1)",
				}}
				transition={{ duration: reduced ? 0 : 0.22 }}
			/>
			<div className="absolute inset-0 bg-linear-to-t from-[#090a0c] via-[#090a0c]/85 via-30% to-transparent to-65% @min-[36rem]:via-15% @min-[36rem]:to-55%" />
		</motion.div>
	);
}
