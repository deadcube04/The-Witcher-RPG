import { useArchiveArtwork } from "@/features/themes/ArchiveArtworkContext";
import { displayImage } from "@/shared/lib/display-image";
import { motion, useReducedMotion } from "motion/react";
import { archiveArt } from "@/shared/lib/system-art";
import type { ReactNode } from "react";
import { PiArrowUpRightThin } from "react-icons/pi";

export function ArchiveEyebrow({ children }: { children: ReactNode }) {
	return (
		<p
			data-eyebrow
			className="text-xs font-semibold tracking-wide text-(--accent)"
		>
			{children}
		</p>
	);
}

export function PageMasthead({
	eyebrow,
	title,
	description,
	actions,
	compact = false,
}: {
	eyebrow: string;
	title: string;
	description?: string;
	actions?: ReactNode;
	compact?: boolean;
}) {
	const reduced = useReducedMotion();
	return (
		<header
			className={`flex flex-wrap items-center justify-between gap-4 ${compact ? "mb-4" : "mb-6"}`}
		>
			<motion.div
				initial={reduced ? false : { opacity: 0.8, y: 6 }}
				animate={{ opacity: 1, y: 0 }}
				transition={{ duration: reduced ? 0 : 0.24, ease: [0.32, 0.72, 0, 1] }}
				className="min-w-0 max-w-3xl flex-1 basis-80"
			>
				<span className="sr-only">{eyebrow}</span>
				<h1 className="font-serif text-[clamp(2rem,3.5vw,3rem)] font-semibold leading-tight tracking-tight wrap-anywhere text-balance">
					{title}
				</h1>
				{description && (
					<p className="mt-1 max-w-2xl text-sm leading-5 text-(--muted)">
						{description}
					</p>
				)}
			</motion.div>
			{actions && (
				<div className="flex flex-wrap gap-3 lg:justify-end">{actions}</div>
			)}
		</header>
	);
}

export function ArchivePanel({
	children,
	className = "",
	label,
}: {
	children: ReactNode;
	className?: string;
	label?: string;
}) {
	return (
		<section
			aria-label={label}
			className={`min-w-0 rounded-xl border border-(--edge)/60 bg-(--surface) ${className}`}
		>
			{children}
		</section>
	);
}

export function MediaFrame({
	src,
	alt,
	children,
	className = "",
	priority = false,
	tone = "photo",
}: {
	src: string;
	alt: string;
	children?: ReactNode;
	className?: string;
	priority?: boolean;
	tone?: "photo" | "brand" | "archive";
}) {
	const reduced = useReducedMotion();
	const themedSrc = useArchiveArtwork(src);
	const elementalHero =
		src === "/textures/nexus-archive-hero.webp" && themedSrc !== src;
	return (
		<div
			className={`relative isolate overflow-hidden rounded-xl bg-(--surface-raised) ring-1 ring-(--edge)/50 ${tone === "photo" ? "[&_[data-eyebrow]]:text-(--media-accent)" : ""} ${className}`}
		>
			<motion.img
				initial={reduced ? false : { scale: 1.075 }}
				animate={{ scale: 1 }}
				transition={{ duration: reduced ? 0 : 1.2, ease: [0.2, 0.8, 0.2, 1] }}
				key={themedSrc}
				onError={(event) => {
					const image = event.currentTarget;
					if (image.getAttribute("src") !== archiveArt.home)
						image.src = archiveArt.home;
				}}
				src={displayImage(themedSrc) ?? archiveArt.home}
				alt={alt}
				loading={priority ? "eager" : "lazy"}
				fetchPriority={priority ? "high" : "auto"}
				className={
					"absolute inset-0 size-full object-cover " +
					(elementalHero
						? themedSrc.endsWith("ordem-medo-hero.webp")
							? "object-right "
							: "object-[80%_50%] "
						: "") +
					(tone === "brand" ? "opacity-20 mix-blend-luminosity" : "")
				}
			/>
			<div
				aria-hidden="true"
				className={
					tone === "archive"
						? elementalHero
							? "absolute inset-0 bg-linear-to-r from-black/80 via-black/45 to-transparent sm:from-black/65 sm:via-black/25"
							: "absolute inset-0 bg-linear-to-r from-black/35 via-black/5 to-transparent"
						: tone === "brand"
							? "absolute inset-0 bg-linear-to-r from-(--surface) via-(--surface)/80 to-transparent"
							: "absolute inset-0 bg-[linear-gradient(90deg,var(--scrim)_0%,color-mix(in_srgb,var(--scrim)_86%,transparent)_42%,color-mix(in_srgb,var(--scrim)_28%,transparent)_100%)]"
				}
			/>
			<div className="relative z-10">{children}</div>
		</div>
	);
}

export function ArrowMark() {
	return (
		<span className="grid size-9 shrink-0 place-items-center rounded-full bg-current/10">
			<PiArrowUpRightThin aria-hidden="true" className="size-4" />
		</span>
	);
}
