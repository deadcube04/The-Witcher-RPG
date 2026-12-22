import { useId, type ReactNode } from "react";
import { RpgVisualProvider } from "@/components/primitives/RpgVisualProvider";
import type { ResolvedTheme } from "@/features/themes/definitions";

const paperTheme = {
	id: "neutral",
	name: "Ficha de agente",
	description: "Papel e tinta da ficha de Ordem Paranormal.",
	mode: "light",
	classes:
		"[--accent:#282420] [--media-accent:#282420] [--canvas:#dfceb4] [--panel:#e6d7c0] [--surface:#eee2cf] [--surface-raised:#f4eadd] [--ink:#282420] [--muted:#574c40] [--edge:#97846d] [--danger:#962e34] [--success:#315c40] [--shadow:#32251b26] [--scrim:#282420] [--on-accent:#eee2cf] [color-scheme:light] [scrollbar-color:var(--edge)_var(--surface)]",
	decoration: "",
	mark: "",
	duration: 0,
	offset: 0,
	palette: {
		accent: "#282420",
		canvas: "#dfceb4",
		surface: "#eee2cf",
		surfaceRaised: "#f4eadd",
		ink: "#282420",
		muted: "#574c40",
		edge: "#97846d",
		danger: "#962e34",
		success: "#315c40",
	},
} satisfies ResolvedTheme;

export function OrdemSheetPaper({
	children,
	preview = false,
}: {
	children: ReactNode;
	preview?: boolean;
}) {
	const title = useId();
	return (
		<RpgVisualProvider theme={paperTheme}>
			<article
				aria-labelledby={title}
				data-ordem-sheet
				className={`@container relative isolate min-w-0 border border-(--ink) bg-(--surface) p-3 text-(--ink) before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[url('/textures/ordem-paper.jpg')] before:bg-cover before:bg-top before:opacity-65 before:saturate-55 before:shadow-[inset_0_0_3.5rem_#73533555] selection:bg-(--ink) selection:text-(--surface) ${preview ? "@min-[50rem]:p-4" : "sm:p-5"} ${paperTheme.classes}`}
			>
				<div
					className={
						preview
							? "border-y-2 border-(--ink) py-2 text-center"
							: "border-y-2 border-(--ink) px-1 py-3 sm:px-2 sm:py-4"
					}
				>
					<h1
						id={title}
						className={`font-serif leading-none font-black tracking-tight uppercase ${preview ? "text-[clamp(1.45rem,8cqw,3.25rem)]" : "text-3xl sm:text-5xl"}`}
					>
						Ficha de agente
					</h1>
					<p className="mt-1 text-xs leading-tight font-semibold tracking-widest uppercase">
						Ordem Paranormal RPG
					</p>
				</div>
				{children}
			</article>
		</RpgVisualProvider>
	);
}
