import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { PiArrowRight } from "react-icons/pi";
import type { EncyclopediaSummary } from "@/shared/contracts/encyclopedia";
import { ClassPortrait } from "@/features/classes/ClassPortrait";

const captions = new Map([
	["combatente", "Enfrenta o perigo de frente com armas e treinamento tático."],
	[
		"especialista",
		"Usa técnica e investigação para encontrar saídas improváveis.",
	],
	["ocultista", "Conjura rituais e explora os segredos do Outro Lado."],
	[
		"sobrevivente",
		"Improvisa para sobreviver ao primeiro encontro com o horror.",
	],
]);

function caption(entry: EncyclopediaSummary) {
	const slug =
		entry.attributes.category === "classes" ? entry.attributes.slug : "";
	return captions.get(slug) ?? entry.summary;
}

export function ClassGallery({
	items,
	preview,
}: {
	items: EncyclopediaSummary[];
	preview: (id: string) => void;
}) {
	const [focus, setFocus] = useState<string>();
	const [hover, setHover] = useState<string>();
	const active = hover ?? focus;
	const reduced = useReducedMotion();
	return (
		<section
			aria-label="Escolha uma classe"
			className="grid items-stretch gap-3 @min-[36rem]:grid-cols-2 @min-[67rem]:grid-cols-4"
		>
			{items.map((item) => {
				const selected = active === item.id;
				return (
					<motion.div
						key={item.id}
						initial={false}
						animate={{
							scale: selected && !reduced ? 1.012 : 1,
						}}
						transition={{
							duration: reduced ? 0 : 0.22,
							ease: [0.22, 1, 0.36, 1],
						}}
						exit={
							reduced
								? undefined
								: { opacity: 0, transition: { duration: 0.16 } }
						}
						className="relative min-w-0"
					>
						<Link
							id={"class-" + item.id}
							to="/encyclopedia/classes/$classId"
							params={{ classId: item.id }}
							aria-label={item.name}
							onPointerEnter={(e) => {
								if (e.pointerType === "mouse") {
									setHover(item.id);
									preview(item.id);
								}
							}}
							onPointerLeave={() => setHover(undefined)}
							onFocus={(e) => {
								if (e.currentTarget.matches(":focus-visible")) {
									setHover(undefined);
									setFocus(item.id);
									preview(item.id);
								}
							}}
							onBlur={() => setFocus(undefined)}
							className="relative isolate flex h-full flex-col overflow-hidden border border-(--edge) bg-(--surface) text-(--ink) before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] before:bg-cover before:opacity-45 before:mix-blend-luminosity [[data-archive-element]_&]:before:mix-blend-soft-light [[data-color-mode=light]_&]:before:opacity-10 hover:border-(--accent) focus-visible:outline-2 focus-visible:outline-offset-4"
						>
							<div className="relative h-[clamp(15rem,55vw,20rem)] border-b-[6px] border-(--edge) [border-image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))_40_stretch] @min-[36rem]:h-[20rem] @min-[67rem]:h-[clamp(16rem,24cqw,25rem)]">
								<ClassPortrait entry={item} muted={!!active && !selected} />
							</div>
							<div className="relative flex-1 px-4 py-4 @min-[75rem]:px-5">
								<div className="flex items-center justify-between gap-2 border-b border-(--edge) pb-2">
									<h2 className="min-w-0 font-serif text-3xl font-semibold leading-tight tracking-tight wrap-anywhere @min-[67rem]:text-[clamp(1.6rem,2.5cqw,2.6rem)]">
										{item.name}
									</h2>
									<PiArrowRight
										aria-hidden
										className="size-5 shrink-0 text-(--accent)"
									/>
								</div>
								<p className="mt-3 min-h-15 text-sm leading-6 text-(--muted)">
									{caption(item)}
								</p>
							</div>
						</Link>
					</motion.div>
				);
			})}
		</section>
	);
}
