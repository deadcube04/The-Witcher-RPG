import { RpgButton } from "@/components/primitives/RpgControls";
import { RpgVisualProvider } from "@/components/primitives/RpgVisualProvider";
import type { ResolvedTheme } from "@/features/themes/definitions";

type Props = {
	theme: ResolvedTheme;
	active: boolean;
	pending: boolean;
	unavailable?: boolean;
	onSelect: () => void;
};

export function AppearanceThemeCard({
	theme,
	active,
	pending,
	unavailable = false,
	onSelect,
}: Props) {
	return (
		<section
			aria-label={theme.name}
			className={`${theme.classes} flex min-w-0 flex-col border bg-(--surface) text-(--ink) ${active ? "border-2 border-(--accent)" : "border-(--edge)/80"}`}
		>
			<div
				aria-hidden="true"
				className={`relative isolate flex min-h-24 items-center gap-4 border-b border-(--edge) bg-(--canvas) bg-[url('/textures/archive-grain.svg')] bg-blend-overlay p-4 ${theme.archiveArtwork && theme.id !== "nexus" ? "overflow-hidden before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-header-image,url('/textures/nexus-archive-header.webp'))] before:bg-cover before:bg-right before:opacity-45 after:absolute after:inset-0 after:-z-10 after:bg-linear-to-r after:from-(--canvas) after:via-(--canvas)/60 after:to-transparent" : ""}`}
			>
				{theme.id === "nexus" && (
					<img
						src="/brand/nexus-symbol.svg"
						alt=""
						className="size-12 shrink-0 opacity-80"
					/>
				)}
				<div className="min-w-0 flex-1">
					<span className="block font-serif text-xl font-semibold leading-tight">
						{theme.name}
					</span>
					<div className="mt-3 flex h-5 max-w-36 gap-px border border-(--edge)">
						<span className="flex-1 bg-(--canvas)" />
						<span className="flex-1 bg-(--surface-raised)" />
						<span className="flex-1 bg-(--ink)" />
						<span className="flex-1 bg-(--accent)" />
					</div>
				</div>
			</div>
			<div className="flex flex-1 flex-col gap-3 p-4">
				<h3 className="sr-only">{theme.name}</h3>
				<p className="text-xs font-semibold text-(--accent)">
					{active
						? "Tema ativo"
						: theme.id.startsWith("ordem-")
							? "Exclusivo de Ordem Paranormal"
							: "Disponível em todos os sistemas"}
				</p>
				<p className="grow text-sm leading-6 text-(--muted)">
					{theme.description}
				</p>
				{unavailable && (
					<p className="text-xs leading-5 text-(--muted)">
						Selecione Ordem Paranormal em Sistemas para aplicar este tema.
					</p>
				)}
				<RpgVisualProvider theme={theme} archive>
					<RpgButton
						secondary={!active}
						disabled={pending || active || unavailable}
						onClick={onSelect}
					>
						{active ? "Selecionado" : "Aplicar " + theme.name}
					</RpgButton>
				</RpgVisualProvider>
			</div>
		</section>
	);
}
