import { displayImage } from "@/shared/lib/display-image";
import { useState } from "react";
import {
	elementVisuals,
	type BestiaryElementKey,
} from "@/features/bestiary/element-visuals";

type Props = {
	src: string | null;
	name: string;
	element: BestiaryElementKey | null;
	className?: string;
	priority?: boolean;
	archive?: boolean;
};

export function BestiaryPortrait({
	src,
	name,
	element,
	className = "",
	priority = false,
	archive = false,
}: Props) {
	return (
		<PortraitContent
			key={src ?? "missing"}
			src={displayImage(src) ?? null}
			name={name}
			element={element}
			className={className}
			priority={priority}
			archive={archive}
		/>
	);
}

function PortraitContent({
	src,
	name,
	element,
	className = "",
	priority = false,
	archive = false,
}: Props) {
	const [failed, setFailed] = useState(false);
	const visual = element ? elementVisuals[element] : null;
	return (
		<div
			className={`relative isolate overflow-hidden bg-[#151413] ${archive && src && !failed ? "before:absolute before:inset-0 before:-z-10 before:bg-[url('/textures/ordem-paper.jpg')] before:bg-cover before:bg-center before:saturate-35 before:brightness-85 after:absolute after:inset-0 after:pointer-events-none after:shadow-[inset_0_0_2.5rem_#33281dbb] after:bg-[url('/textures/archive-grain.svg')] after:mix-blend-multiply after:opacity-45" : ""} ${className}`}
		>
			{src && !failed ? (
				<img
					src={src}
					alt={name}
					loading={priority ? "eager" : "lazy"}
					fetchPriority={priority ? "high" : "auto"}
					onError={() => setFailed(true)}
					className="size-full object-contain"
				/>
			) : (
				<div
					role="img"
					aria-label={`Sem registro visual de ${name}`}
					className="grid size-full min-h-44 place-items-center bg-[url('/textures/ordem-paper.jpg')] bg-cover bg-center p-5 text-center [[data-archive-element]_&]:bg-[image:var(--archive-paper-image)] [[data-archive-element]_&]:bg-size-[100%_100%] [[data-archive-element]_&]:text-(--ink)"
				>
					<div>
						<span
							aria-hidden="true"
							className="font-serif text-6xl text-[#382c22] [[data-archive-element]_&]:text-(--ink)"
						>
							{name.charAt(0)}
						</span>
						<p className="mt-3 font-mono text-[10px] uppercase tracking-[0.2em] text-[#382c22] [[data-archive-element]_&]:text-(--ink)">
							Registro visual ausente
						</p>
						<p className="mt-2 font-serif text-xl text-[#382c22] [[data-archive-element]_&]:text-(--ink)">
							{name}
						</p>
					</div>
				</div>
			)}
			{visual && (
				<span
					aria-hidden="true"
					className="absolute inset-x-0 bottom-0 h-12 bg-linear-to-t from-black/20 to-transparent"
				/>
			)}
		</div>
	);
}
