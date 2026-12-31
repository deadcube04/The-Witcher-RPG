import { Portrait } from "@/components/media/RpgImage";

function MissingPortrait() {
	return (
		<span className="relative isolate block size-full bg-[color:var(--archive-dossier,#201d18)] bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] bg-size-[100%_100%] bg-center">
			<svg
				aria-hidden="true"
				viewBox="0 0 100 100"
				preserveAspectRatio="none"
				className="absolute inset-0 size-full text-[#b8a487]/70"
			>
				<path
					d="M 5 5 L 95 95 M 95 5 L 5 95"
					fill="none"
					stroke="currentColor"
					strokeWidth="1.2"
					vectorEffect="non-scaling-stroke"
				/>
				<rect
					x="5"
					y="5"
					width="90"
					height="90"
					fill="none"
					stroke="currentColor"
					strokeWidth=".65"
					vectorEffect="non-scaling-stroke"
				/>
			</svg>
		</span>
	);
}

export function CharacterArchivePortrait({
	name,
	src,
	className,
}: {
	name: string;
	src?: string | null;
	className: string;
}) {
	return (
		<Portrait
			name={name}
			src={src}
			fallback={<MissingPortrait />}
			className={`border border-(--edge) ${className}`}
		/>
	);
}
