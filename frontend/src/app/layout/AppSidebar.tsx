import { allowed } from "@/shared/api/access";
import { Portrait } from "@/components/media/RpgImage";
import { Link, useRouterState } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import type { FocusEventHandler, MouseEventHandler } from "react";
import {
	PiBooksThin,
	PiBookOpenThin,
	PiGearThin,
	PiHouseLineThin,
	PiPawPrintThin,
	PiScrollThin,
	PiSwordThin,
	PiUserCircleThin,
} from "react-icons/pi";

import { NexusBrand } from "@/components/brand/NexusBrand";

const navigation = [
	{ to: "/", label: "Início", Icon: PiHouseLineThin },
	{ to: "/campaigns", label: "Campanhas", Icon: PiSwordThin },
	{ to: "/characters", label: "Fichas", Icon: PiScrollThin },

	{ to: "/systems", label: "Sistemas", Icon: PiBooksThin },
	{ to: "/encyclopedia", label: "Enciclopédia", Icon: PiBookOpenThin },
	{ to: "/bestiary", label: "Bestiário", Icon: PiPawPrintThin },
	{ to: "/settings", label: "Configurações", Icon: PiGearThin },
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
}: (typeof navigation)[number] & { collapsed: boolean; currentPath: string }) {
	const reduced = useReducedMotion();
	const isActive = isNavigationItemActive(to, currentPath);
	return (
		<Link
			to={to}
			aria-label={label}
			aria-current={isActive ? "page" : undefined}
			title={collapsed ? label : undefined}
			className={`relative isolate flex min-h-11 items-center gap-3 rounded-lg text-sm focus-visible:outline-2 focus-visible:outline-(--accent) ${collapsed ? "justify-center" : "px-3"} ${isActive ? "text-(--accent) font-semibold" : "text-(--muted) hover:bg-(--surface-raised) hover:text-(--ink)"}`}
		>
			{isActive && (
				<motion.span
					aria-hidden="true"
					layoutId={reduced ? undefined : "current-section"}
					transition={{ type: "spring", stiffness: 450, damping: 38 }}
					className="absolute inset-0 -z-10 rounded-lg bg-(--accent)/12"
				/>
			)}
			<Icon aria-hidden="true" className="size-6 shrink-0" />
			{!collapsed && <span className="truncate">{label}</span>}
		</Link>
	);
}

export function AppSidebar({
	collapsed,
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
				animate={{ width: collapsed ? 76 : 248 }}
				transition={{
					duration: reducedMotion ? 0 : 0.22,
					ease: [0.32, 0.72, 0, 1],
				}}
				aria-label="Menu da aplicação"
				onMouseEnter={onMouseEnter}
				onMouseLeave={onMouseLeave}
				onFocus={onFocus}
				onBlur={onBlur}
				className="fixed inset-y-0 left-0 z-40 hidden flex-col overflow-hidden border-r border-(--edge)/60 bg-(--surface) p-3 md:flex"
			>
				<Link
					to="/"
					aria-label="NEXUS - início"
					className={`flex min-h-15 items-center gap-3 rounded-2xl px-3 text-(--accent) focus-visible:outline-2 ${collapsed ? "justify-center px-0" : ""}`}
				>
					<NexusBrand compact={collapsed} />
				</Link>
				<nav className="mt-3 min-h-0 flex-1 space-y-1 overflow-y-auto">
					{navigation
						.filter((item) => allowed(item.to))
						.map((item) => (
							<NavigationLink
								key={item.to}
								{...item}
								collapsed={collapsed}
								currentPath={currentPath}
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
				className="fixed inset-x-0 bottom-0 pb-[env(safe-area-inset-bottom)] z-40 grid grid-cols-12 border-t border-(--edge) bg-(--surface) px-1 pt-1 md:hidden"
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
							className={`grid min-h-11 place-items-center rounded-lg py-1 text-[11px] focus-visible:outline-2 ${to === "/encyclopedia" || to === "/bestiary" || to === "/settings" ? "col-span-4" : "col-span-3"} ${isNavigationItemActive(to, currentPath) ? "bg-(--accent) text-(--on-accent)" : "text-(--muted)"}`}
						>
							<Icon aria-hidden="true" className="size-5" />
							<span>{label}</span>
						</Link>
					))}
			</nav>
		</>
	);
}
