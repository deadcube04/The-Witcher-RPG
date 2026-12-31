import { systemArt } from "@/shared/lib/system-art";

export const campaignPaperFrame =
	"border-[6px] border-(--edge) [border-image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))_30_stretch] [[data-color-mode=light]_&]:border-2 [[data-color-mode=light]_&]:[border-image:none]";
export const campaignPanel =
	"relative isolate border border-(--edge)/70 bg-(--surface) p-4 before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] before:bg-cover before:bg-center before:opacity-25 before:mix-blend-soft-light [[data-theme=neutral]_&]:before:opacity-20 [[data-theme=neutral]_&]:before:mix-blend-soft-light [[data-color-mode=light]_&]:before:bg-[url('/textures/archive-grain.svg')] [[data-color-mode=light]_&]:before:opacity-10 [[data-color-mode=light]_&]:before:mix-blend-soft-light";
export const campaignSectionLabel =
	"font-mono text-sm font-semibold uppercase tracking-[0.16em] text-(--ink)";
export const campaignPrimaryAction =
	"inline-flex min-h-11 items-center justify-center gap-3 rounded-sm border border-(--edge) bg-[color:var(--archive-action,var(--accent))] bg-[url('/textures/archive-grain.svg')] bg-blend-multiply px-4 py-2 font-serif text-xl font-semibold text-[color:var(--archive-action-ink,var(--on-accent))] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4";
export const campaignSecondaryAction =
	"inline-flex min-h-11 items-center justify-center gap-2 rounded-sm border border-(--edge) px-3 py-2 font-serif text-lg text-(--ink) hover:border-(--accent) hover:text-(--accent) focus-visible:outline-2 focus-visible:outline-offset-4";

export function campaignArt(slug?: string, header = false) {
	return slug === "ordem-paranormal"
		? header
			? "/textures/nexus-archive-header.webp"
			: "/textures/nexus-archive-hero.webp"
		: systemArt(slug);
}
