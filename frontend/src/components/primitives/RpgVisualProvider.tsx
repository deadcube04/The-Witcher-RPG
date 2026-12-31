import { ArchiveArtworkContext } from "@/features/themes/ArchiveArtworkContext";
import { theme as antTheme, ConfigProvider } from "antd";
import ptBR from "antd/locale/pt_BR";
import type { ReactNode } from "react";
import type { ResolvedTheme } from "@/features/themes/definitions";

export function RpgVisualProvider({
	theme,
	children,
	archive = false,
}: {
	theme: ResolvedTheme;
	children: ReactNode;
	archive?: boolean;
}) {
	return (
		<ConfigProvider
			locale={ptBR}
			modal={{
				classNames: {
					root:
						theme.classes +
						(archive
							? " [&_.ant-modal-content]:border! [&_.ant-modal-content]:border-(--edge)! [&_.ant-modal-content]:rounded-sm! [&_.ant-modal-title]:font-serif! [&_.ant-modal-title]:text-2xl! [&_.ant-btn]:rounded-sm! [&_.ant-input]:rounded-sm! [&_.ant-select-selector]:rounded-sm! " +
								(theme.archiveArtwork && theme.mode !== "light"
									? "[&_.ant-modal-content]:bg-[linear-gradient(transparent,color-mix(in_srgb,var(--surface)_60%,transparent)),var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))]! [&_.ant-modal-content]:bg-size-[cover]!"
									: "")
							: ""),
				},
			}}
			tooltip={{ classNames: { root: theme.classes } }}
			theme={{
				algorithm:
					theme.mode === "light"
						? antTheme.defaultAlgorithm
						: antTheme.darkAlgorithm,
				token: {
					colorPrimary: theme.palette.accent,
					colorBgContainer: theme.palette.surface,
					colorBgElevated: theme.palette.surfaceRaised,
					colorBgBase: theme.palette.canvas,
					colorText: theme.palette.ink,
					colorTextSecondary: theme.palette.muted,
					colorTextPlaceholder: theme.palette.muted,
					colorBorder: theme.palette.edge,
					colorError: theme.palette.danger,
					colorSuccess: theme.palette.success,
					borderRadius: archive ? 2 : 8,
					controlHeight: 44,
					motion: false,
				},
			}}
		>
			<ArchiveArtworkContext.Provider value={theme.archiveArtwork}>
				{children}
			</ArchiveArtworkContext.Provider>
		</ConfigProvider>
	);
}
