import { displayImage } from "@/shared/lib/display-image";
import { useState } from "react";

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
}: {
	src?: string | null;
	name: string;
	className: string;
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
				name.trim().slice(0, 1).toUpperCase()
			)}
		</span>
	);
}
