import { displayImage } from "@/shared/lib/display-image";
import { useState, type ReactNode } from "react";

export function RpgImage({
	src,
	alt,
	className = "aspect-square w-full rounded-xl",
}: {
	src?: string | null;
	alt: string;
	className?: string;
}) {
	return (
		<ImageContent
			key={src || "empty"}
			src={displayImage(src)}
			alt={alt}
			className={className}
		/>
	);
}
function ImageContent({
	src,
	alt,
	className,
}: {
	src?: string | null;
	alt: string;
	className: string;
}) {
	const [failed, setFailed] = useState(false);
	return (
		<div
			className={`overflow-hidden border border-(--edge) bg-(--surface-raised) ${className}`}
		>
			{src && !failed ? (
				<img
					src={src}
					alt={alt}
					onError={() => setFailed(true)}
					className="h-full w-full object-contain"
					loading="lazy"
				/>
			) : (
				<div className="grid h-full min-h-24 place-items-center p-4 text-center text-xs text-(--muted)">
					{src ? "Imagem indisponível" : "Sem imagem"}
				</div>
			)}
		</div>
	);
}

export function Portrait({
	src: source,
	name,
	className,
	fallback,
}: {
	src?: string | null;
	name: string;
	className: string;
	fallback?: ReactNode;
}) {
	const [failed, setFailed] = useState<string>();
	const src = displayImage(source);
	return (
		<span
			aria-hidden="true"
			className={`grid shrink-0 place-items-center overflow-hidden bg-(--surface-raised) font-serif text-(--accent) ${className}`}
		>
			{src && failed !== src ? (
				<img
					src={src}
					alt=""
					referrerPolicy="no-referrer"
					onError={() => setFailed(src)}
					className="size-full object-cover"
				/>
			) : (
				(fallback ?? name.trim().slice(0, 1).toUpperCase())
			)}
		</span>
	);
}

export function ArchiveImagePlaceholder() {
	return (
		<span className="relative isolate grid size-full place-items-center overflow-hidden bg-[color:var(--archive-dossier,#201d18)] bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] bg-size-[100%_100%] bg-center">
			<svg
				aria-hidden="true"
				viewBox="0 0 100 52"
				preserveAspectRatio="none"
				className="absolute inset-0 size-full text-[#b8a487]/70"
			>
				<path
					d="M 4 4 L 96 48 M 96 4 L 4 48"
					fill="none"
					stroke="currentColor"
					strokeWidth="1.2"
					vectorEffect="non-scaling-stroke"
				/>
				<rect
					x="4"
					y="4"
					width="92"
					height="44"
					fill="none"
					stroke="currentColor"
					strokeWidth=".65"
					vectorEffect="non-scaling-stroke"
				/>
			</svg>
		</span>
	);
}
