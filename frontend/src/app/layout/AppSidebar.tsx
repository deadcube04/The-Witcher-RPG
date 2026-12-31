import {
	NexusBestiaryIcon,
	NexusCampaignIcon,
	NexusEncyclopediaIcon,
	NexusHomeIcon,
	NexusSettingsIcon,
	NexusSheetIcon,
} from "@/components/primitives/NexusFieldIcon";
import { allowed } from "@/shared/api/access";
import { Portrait } from "@/components/media/RpgImage";
import { Link, useRouterState } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import type { FocusEventHandler, MouseEventHandler } from "react";
import { PiUserCircleThin } from "react-icons/pi";

import { NexusBrand } from "@/components/brand/NexusBrand";

const navigation = [
	{ to: "/", label: "Início", Icon: NexusHomeIcon },
	{ to: "/campaigns", label: "Campanhas", Icon: NexusCampaignIcon },
	{ to: "/characters", label: "Fichas", Icon: NexusSheetIcon },

	{ to: "/encyclopedia", label: "Enciclopédia", Icon: NexusEncyclopediaIcon },
	{ to: "/bestiary", label: "Bestiário", Icon: NexusBestiaryIcon },
	{ to: "/settings", label: "Configurações", Icon: NexusSettingsIcon },
] as const;

function isNavigationItemActive(
	to: (typeof navigation)[number]["to"],
	currentPath: string,
): boolean {
	return to === "/"
		? currentPath === "/"
		: currentPath === to || currentPath.startsWith(`${to}/`);
}

type Props = {
	collapsed: boolean;
	archivePage?: boolean;
	archiveTexture?: boolean;
	onMouseEnter: MouseEventHandler<HTMLElement>;
	onMouseLeave: MouseEventHandler<HTMLElement>;
	onFocus: FocusEventHandler<HTMLElement>;
	onBlur: FocusEventHandler<HTMLElement>;
	systemName?: string;
	userName?: string;
	avatarUrl?: string | null;
};

function NavigationLink({
	to,
	label,
	Icon,
	collapsed,
	currentPath,
	archivePage,
}: (typeof navigation)[number] & {
	collapsed: boolean;
	currentPath: string;
	archivePage?: boolean;
}) {
	const reduced = useReducedMotion();
	const isActive = isNavigationItemActive(to, currentPath);
	return (
		<Link
			to={to}
			aria-label={label}
			aria-current={isActive ? "page" : undefined}
			title={collapsed ? label : undefined}
			className={`relative isolate flex min-h-11 items-center gap-3 ${archivePage ? "min-h-13 rounded-none gap-2.5! font-serif text-[1.12rem] xl:text-xl 2xl:text-[1.35rem]" : "rounded-lg text-sm"} focus-visible:outline-2 focus-visible:outline-(--accent) ${collapsed ? "justify-center" : archivePage ? "px-2" : "px-3"} ${isActive ? (archivePage ? "text-[color:var(--archive-action-ink,var(--on-accent))] font-semibold" : "text-(--accent) font-semibold") : archivePage ? "text-(--ink) hover:bg-(--surface-raised)" : "text-(--muted) hover:bg-(--surface-raised) hover:text-(--ink)"}`}
		>
			{isActive && (
				<motion.span
					aria-hidden="true"
					layoutId={reduced ? undefined : "current-section"}
					transition={{ type: "spring", stiffness: 450, damping: 38 }}
					className={`absolute inset-0 -z-10 bg-(--accent)/12 ${archivePage ? "rounded-none border-l-4 border-(--accent) bg-[color:var(--archive-action,var(--accent))] bg-[url('/textures/archive-grain.svg')] bg-blend-multiply" : "rounded-lg"}`}
				/>
			)}
			<Icon
				aria-hidden="true"
				className={archivePage ? "size-7 shrink-0" : "size-6 shrink-0"}
			/>
			{!collapsed && <span className="truncate">{label}</span>}
		</Link>
	);
}

export function AppSidebar({
	collapsed,
	archivePage,
	archiveTexture,
	onMouseEnter,
	onMouseLeave,
	onFocus,
	onBlur,
	systemName,
	userName,
	avatarUrl,
}: Props) {
	const reducedMotion = useReducedMotion();
	const currentPath = useRouterState({
		select: (state) => state.location.pathname,
	});
	return (
		<>
			<motion.aside
				initial={false}
				animate={archivePage ? undefined : { width: collapsed ? 76 : 248 }}
				transition={{
					duration: reducedMotion ? 0 : 0.22,
					ease: [0.32, 0.72, 0, 1],
				}}
				aria-label="Menu da aplicação"
				onMouseEnter={onMouseEnter}
				onMouseLeave={onMouseLeave}
				onFocus={onFocus}
				onBlur={onBlur}
				className={`fixed inset-y-0 left-0 z-40 hidden flex-col overflow-hidden border-r border-(--edge)/60 p-3 ${archivePage ? `isolate lg:flex bg-(--canvas) before:absolute before:inset-0 before:-z-10 ${collapsed ? "lg:w-19!" : "lg:w-52! xl:w-58! 2xl:w-62!"} ${archiveTexture ? "before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] before:bg-size-[auto_100%] before:bg-left before:opacity-90" : "before:bg-[url('/textures/archive-grain.svg')] before:opacity-15 before:mix-blend-soft-light"}` : "bg-(--surface) md:flex"}`}
			>
				<Link
					to="/"
					aria-label="NEXUS - início"
					className={`flex min-h-15 items-center gap-3 px-3 text-(--accent) focus-visible:outline-2 ${archivePage ? "justify-center border-b border-(--edge) pb-4 pt-6" : "rounded-2xl"} ${collapsed ? "justify-center px-0" : ""}`}
				>
					{archivePage && !collapsed ? (
						<span
							aria-hidden="true"
							className="flex flex-col items-center text-(--ink)"
						>
							<img
								src="/brand/nexus-symbol.svg"
								alt=""
								className="size-20 sepia saturate-50 brightness-125"
							/>
							<span className="mt-1 font-serif text-[2.35rem] xl:text-[2.6rem] 2xl:text-[2.9rem] font-semibold leading-none tracking-[0.08em]">
								NEXUS
							</span>
							<span className="mt-3 h-0.5 w-32 bg-(--accent)" />
						</span>
					) : (
						<NexusBrand compact={collapsed} />
					)}
				</Link>
				<nav
					className={`min-h-0 flex-1 space-y-1 overflow-y-auto ${archivePage && !collapsed ? "mt-7" : "mt-3"}`}
				>
					{navigation
						.filter((item) => allowed(item.to))
						.map((item) => (
							<NavigationLink
								key={item.to}
								{...item}
								collapsed={collapsed}
								currentPath={currentPath}
								archivePage={archivePage}
							/>
						))}
				</nav>
				<div className="space-y-2 border-t border-(--edge)/60 pt-3">
					{!collapsed && (
						<p className="px-3 py-2 font-mono text-[9px] uppercase tracking-[0.2em] text-(--muted)">
							{systemName ?? "Selecionando universo…"}
						</p>
					)}
					<Link
						to="/settings/profile"
						aria-label={userName ?? "Seu perfil"}
						className={`flex min-h-12 items-center gap-3 rounded-2xl text-sm hover:bg-(--surface-raised) focus-visible:outline-2 ${collapsed ? "justify-center" : "px-2"}`}
					>
						{avatarUrl ? (
							<Portrait
								name={userName ?? "Perfil"}
								src={avatarUrl}
								className="size-9 rounded-full text-xl"
							/>
						) : (
							<PiUserCircleThin
								aria-hidden="true"
								className="size-8 text-(--accent)"
							/>
						)}
						{!collapsed && (
							<span className="truncate">{userName ?? "Seu perfil"}</span>
						)}
					</Link>
				</div>
			</motion.aside>

			<nav
				aria-label="Navegação principal"
				className={`fixed inset-x-0 bottom-0 pb-[env(safe-area-inset-bottom)] z-40 grid grid-cols-12 border-t border-(--edge) bg-(--surface) px-1 pt-1 ${archivePage ? "lg:hidden" : "md:hidden"}`}
			>
				{navigation
					.filter((item) => allowed(item.to))
					.map(({ to, label, Icon }) => (
						<Link
							key={to}
							to={to}
							aria-label={label}
							aria-current={
								isNavigationItemActive(to, currentPath) ? "page" : undefined
							}
							className={`col-span-4 grid min-h-11 place-items-center rounded-lg py-1 text-[11px] focus-visible:outline-2 ${isNavigationItemActive(to, currentPath) ? "bg-(--accent) text-(--on-accent)" : "text-(--muted)"}`}
						>
							<Icon aria-hidden="true" className="size-6" />
							<span>{label}</span>
						</Link>
					))}
			</nav>
		</>
	);
}
