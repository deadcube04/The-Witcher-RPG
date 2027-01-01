import { createContext, useContext } from "react";
import type { ArchiveArtwork } from "@/features/themes/definitions";

export const ArchiveArtworkContext = createContext<ArchiveArtwork | undefined>(
	undefined,
);

export function useArchiveArtwork(src: string): string {
	const artwork = useContext(ArchiveArtworkContext);
	if (!artwork) return src;
	switch (src) {
		case "/textures/nexus-archive-paper.webp":
			return artwork.paper;
		case "/textures/nexus-archive-hero.webp":
			return artwork.hero;
		case "/textures/nexus-archive-header.webp":
			return artwork.header;
		default:
			return src;
	}
}
