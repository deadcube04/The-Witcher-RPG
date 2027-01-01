import type { ComponentProps } from "react";
import { useArchiveArtwork } from "@/features/themes/ArchiveArtworkContext";

/** Replaces only the known decorative archive art; real portraits and covers are untouched. */
export function ArchiveImage({
	src,
	...props
}: Omit<ComponentProps<"img">, "src"> & { src: string }) {
	return <img {...props} src={useArchiveArtwork(src)} />;
}
