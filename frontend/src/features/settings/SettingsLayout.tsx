import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

const sections = [
	{ to: "/settings/profile", label: "Perfil" },
	{ to: "/settings/appearance", label: "Aparência" },
	{ to: "/settings/systems", label: "Sistemas" },
] as const;

type SettingsRoute = (typeof sections)[number]["to"];

type Props = {
	title: string;
	description: string;
	active?: SettingsRoute;
	children: ReactNode;
};

export function SettingsLayout({
	title,
	description,
	active,
	children,
}: Props) {
	return (
		<div className="mx-auto min-w-0 max-w-[1640px]">
			<header className="relative isolate overflow-hidden border-b-2 border-(--edge) py-5 sm:py-7">
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-y-0 right-0 -z-20 w-3/5 bg-[image:var(--archive-header-image,url('/textures/nexus-archive-header.webp'))] bg-cover bg-position-[right_35%] opacity-80 [[data-color-mode=light]_&]:hidden"
				/>
				<div
					aria-hidden="true"
					className="absolute inset-0 -z-10 bg-linear-to-r from-(--canvas) from-30% via-(--canvas)/75 via-55% to-transparent"
				/>
				{active && (
					<Link
						to="/settings"
						className="mb-2 inline-flex min-h-8 items-center gap-2 text-sm font-semibold text-(--muted) underline decoration-(--edge) underline-offset-4 hover:text-(--ink) focus-visible:outline-2"
					>
						Configurações
					</Link>
				)}
				<h1 className="font-serif text-4xl font-semibold leading-none tracking-tight md:text-[3.4rem]">
					{title}
				</h1>
				<p className="mt-2 max-w-[48ch] font-serif text-xl leading-snug italic text-(--ink)">
					{description}
				</p>
			</header>
			{active && (
				<nav
					aria-label="Seções de configurações"
					className="flex flex-wrap items-stretch gap-x-1 border-b border-(--edge) sm:gap-x-3"
				>
					{sections.map(({ to, label }) => (
						<Link
							key={to}
							to={to}
							aria-current={active === to ? "page" : undefined}
							className={`inline-flex min-h-12 items-center border-b-[3px] px-3 text-lg font-serif hover:text-(--accent) focus-visible:outline-2 ${active === to ? "border-(--accent) font-semibold text-(--ink)" : "border-transparent text-(--muted)"}`}
						>
							{label}
						</Link>
					))}
				</nav>
			)}
			<div className="pt-5 sm:pt-6">{children}</div>
		</div>
	);
}

export function SettingsSectionHeading({
	title,
	description,
}: {
	title: string;
	description?: string;
}) {
	return (
		<div className="mb-4 border-b border-(--edge)/70 pb-3">
			<h2 className="font-serif text-3xl font-semibold leading-tight">
				{title}
			</h2>
			{description && (
				<p className="mt-1 max-w-[65ch] text-sm leading-6 text-(--muted)">
					{description}
				</p>
			)}
		</div>
	);
}
