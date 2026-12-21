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
			className="grid gap-3 @min-[36rem]:grid-cols-2 @min-[58rem]:flex @min-[58rem]:flex-wrap"
		>
			{items.map((item) => {
				const selected = active === item.id;
				return (
					<motion.div
						key={item.id}
						initial={false}
						animate={{
							flexGrow: selected && !reduced ? 3.4 : 1,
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
						className="relative h-[clamp(20rem,85vw,28rem)] min-w-0 basis-[18%] @min-[36rem]:h-[32rem] @min-[58rem]:h-[clamp(31rem,calc(100dvh-14rem),52rem)]"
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
							className="relative flex h-full items-end rounded-xl text-[#fff8ee] focus-visible:outline-2 focus-visible:outline-offset-4"
						>
							<ClassPortrait entry={item} muted={!!active && !selected} />
							<div className="relative w-full px-4 pb-6 @min-[75rem]:px-6 @min-[75rem]:pb-8">
								<div className="flex items-center justify-between gap-1 border-b border-white/35 pb-2">
									<h2 className="font-serif text-3xl leading-tight tracking-tight @min-[58rem]:text-[clamp(1.35rem,2.5cqw,2.8rem)]">
										{item.name}
									</h2>
									<PiArrowRight
										aria-hidden
										className="size-5 shrink-0 @min-[58rem]:@max-[68rem]:hidden"
									/>
								</div>
								<p className="mt-3 line-clamp-3 min-h-15 text-sm leading-5 text-[#f1ebe2]">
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
