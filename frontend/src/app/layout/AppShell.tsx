import { useQuery } from "@tanstack/react-query";
import { Outlet, useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import { AnimatedPage } from "@/components/motion/AnimatedPage";
import { RpgVisualProvider } from "@/components/primitives/RpgVisualProvider";
import { RpgActionFeedback } from "@/components/feedback/RpgActionFeedback";
import { resolveTheme } from "@/features/themes/definitions";
import { queries } from "@/shared/api/queries";
import { AppSidebar } from "@/app/layout/AppSidebar";
import { BestiaryThemeContext } from "@/app/layout/BestiaryThemeContext";
import {
	elementVisuals,
	type BestiaryElementKey,
} from "@/features/bestiary/element-visuals";

import { useColorMode } from "@/features/themes/useColorMode";

const pageContext = [
	[/^\/encyclopedia\/classes/, ["Enciclopédia", "Classes e Trilhas"]],
	[/^\/encyclopedia/, ["NEXUS", "Enciclopédia"]],
	[/^\/$/, ["NEXUS", "Início"]],
	[/^\/campaigns\/[^/]+\/master/, ["Campanhas", "Painel do mestre"]],
	[/^\/campaigns\/new/, ["Campanhas", "Nova campanha"]],
	[/^\/campaigns\/[^/]+/, ["Campanhas", "Detalhes"]],
	[/^\/campaigns/, ["NEXUS", "Campanhas"]],
	[/^\/characters\/new/, ["Fichas", "Novo personagem"]],
	[/^\/characters\/[^/]+\/edit/, ["Fichas", "Editar personagem"]],
	[/^\/characters\/[^/]+/, ["Fichas", "Personagem"]],
	[/^\/characters/, ["NEXUS", "Fichas"]],
	[/^\/bestiary\/[^/]+/, ["Bestiário", "Ficha da ameaça"]],
	[/^\/bestiary/, ["NEXUS", "Bestiário"]],
	[/^\/settings\/systems/, ["Configurações", "Sistemas"]],
	[/^\/settings/, ["NEXUS", "Preferências"]],
	[/^\/admin\/users/, ["Administração", "Usuários"]],
	[/^\/admin\/permissions/, ["Administração", "Permissões"]],
	[/^\/admin\/errors/, ["Administração", "Erros da aplicação"]],
	[/^\/admin\/supplements/, ["Administração", "Pendências do suplemento"]],
	[/^\/admin/, ["Administração", "Painel"]],
] as const;

export function AppShell() {
	const [sidebarHovered, setSidebarHovered] = useState(false);
	const [sidebarFocused, setSidebarFocused] = useState(false);
	const [bestiaryElement, setBestiaryElement] =
		useState<BestiaryElementKey | null>(null);
	const preferences = useQuery(queries.preferences);
	const systems = useQuery(queries.systems);
	const user = useQuery(queries.user);
	const pathname = useRouterState({
		select: (state) => state.location.pathname,
	});
	const isCharacterSheet =
		/^\/characters\/[^/]+\/?$/.test(pathname) && pathname !== "/characters/new";
	const sidebarMode = preferences.data?.sidebarMode ?? "collapsed";
	const pinned = sidebarMode === "expanded";
	const collapsed =
		sidebarMode === "always-collapsed" ||
		(sidebarMode === "collapsed" && !sidebarHovered && !sidebarFocused);
	const colorMode = useColorMode(preferences.data?.colorMode ?? "system");
	const preferredTheme = resolveTheme(
		preferences.data?.activeThemeId ?? null,
		colorMode,
	);
	const theme =
		pathname.startsWith("/bestiary") && bestiaryElement
			? resolveTheme(elementVisuals[bestiaryElement].themeId, colorMode)
			: preferredTheme;
	const activeSystem =
		systems.data?.find(
			(system) => system.id === preferences.data?.activeSystemId,
		) ?? systems.data?.find((system) => system.slug === "ordem-paranormal");
	const [section, page] = pageContext.find(([pattern]) =>
		pattern.test(pathname),
	)?.[1] ?? ["NEXUS", "Página"];
	if (!preferences.data)
		return (
			<div className="grid min-h-dvh place-items-center bg-[#0f1117] p-6 text-[#c9cdd6]">
				{preferences.isError ? (
					<div role="alert">
						<p>Não foi possível carregar sua aparência.</p>
						<button
							type="button"
							className="mt-4 underline focus-visible:outline-2"
							onClick={() => void preferences.refetch()}
						>
							Tentar novamente
						</button>
					</div>
				) : (
					<p role="status">Carregando NEXUS…</p>
				)}
			</div>
		);
	return (
		<div
			data-theme={theme.id}
			data-color-mode={theme.mode ?? "dark"}
			className={
				theme.classes +
				" min-h-[100dvh] max-h-[100dvh] overflow-y-auto scroll-pt-16 scroll-pb-28 md:scroll-pb-6 bg-(--canvas) font-sans text-(--ink) selection:bg-(--accent) selection:text-(--on-accent)"
			}
		>
			<BestiaryThemeContext.Provider value={setBestiaryElement}>
				<RpgVisualProvider theme={theme}>
					<RpgActionFeedback />
					<a
						href="#main-content"
						className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-(--accent) focus:p-3 focus:text-(--on-accent)"
					>
						Pular para conteúdo
					</a>
					<div className="min-h-[100dvh] before:pointer-events-none before:fixed before:inset-0 before:z-30 before:bg-[radial-gradient(circle_at_20%_0%,color-mix(in_srgb,var(--accent)_6%,transparent),transparent_30%)]">
						<AppSidebar
							collapsed={collapsed}
							onMouseEnter={() => setSidebarHovered(true)}
							onMouseLeave={() => setSidebarHovered(false)}
							onFocus={() => setSidebarFocused(true)}
							onBlur={(event) => {
								if (
									!event.currentTarget.contains(
										event.relatedTarget instanceof Node
											? event.relatedTarget
											: null,
									)
								)
									setSidebarFocused(false);
							}}
							systemName={activeSystem?.name}
							userName={user.data?.name}
							avatarUrl={user.data?.avatarUrl}
						/>
						<header
							className={`sticky top-0 z-20 border-b border-(--edge)/50 bg-(--canvas) px-4 py-3 md:px-7 ${pinned ? "md:ml-62" : "md:ml-19"}`}
						>
							<div className="mx-auto flex max-w-[1480px] items-center justify-between gap-4">
								<div className="flex min-w-0 items-center gap-3 text-sm font-semibold">
									<span className="hidden text-(--muted) sm:inline">
										{section}
									</span>
									<span
										aria-hidden="true"
										className="hidden text-(--edge) sm:inline"
									>
										/
									</span>
									<span className="truncate text-(--accent)">{page}</span>
								</div>
								<span className="max-w-[48%] truncate text-xs text-(--muted)">
									{activeSystem?.name ?? "Universo não selecionado"}
								</span>
							</div>
						</header>
						<main
							id="main-content"
							tabIndex={-1}
							className={
								"@container relative z-10 min-w-0 caret-(--accent) [&_:focus-visible]:outline-(--accent) [&_h1]:wrap-anywhere [&_h2]:wrap-anywhere pb-[calc(7rem+env(safe-area-inset-bottom))] outline-none md:pb-10 " +
								(isCharacterSheet
									? "px-4 pt-4 md:px-6 "
									: "px-4 pt-6 md:px-7 ") +
								(pinned ? "md:ml-62" : "md:ml-19")
							}
						>
							{(preferences.isError || systems.isError || user.isError) && (
								<p role="alert" className="mb-6 border border-(--edge) p-4">
									Não foi possível carregar seu contexto.{" "}
									<button
										type="button"
										className="underline"
										onClick={() => {
											void preferences.refetch();
											void systems.refetch();
											void user.refetch();
										}}
									>
										Tentar novamente
									</button>
								</p>
							)}
							<AnimatedPage
								key={
									pathname.startsWith("/encyclopedia/classes")
										? "classes"
										: pathname
								}
								duration={theme.duration}
								offset={theme.offset}
							>
								<Outlet />
							</AnimatedPage>
						</main>
					</div>
				</RpgVisualProvider>
			</BestiaryThemeContext.Provider>
		</div>
	);
}
