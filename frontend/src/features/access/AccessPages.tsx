import { NotificationAction } from "@/shared/lib/notification-messages";
import { useState } from "react";
import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { NexusBrand } from "@/components/brand/NexusBrand";
import { RpgButton } from "@/components/primitives/RpgControls";
import { AppShell } from "@/app/layout/AppShell";
import { archiveArt } from "@/shared/lib/system-art";
import { sessionQuery, client } from "@/shared/api/access";

export function SessionLayout() {
	const login = useRouterState({
		select: (s) => s.location.pathname === "/login",
	});
	const auth = useQuery({
		...sessionQuery,
		enabled: !login,
		refetchOnMount: false,
	});
	if (login) return <Outlet />;
	if (!auth.data) return <LoginPage />;
	return <AppShell />;
}
export function LoginPage() {
	const [busy, setBusy] = useState(false);
	const error = new URLSearchParams(location.search).get("error");
	const reason =
		error === "expired"
			? "Sua sessão expirou. Entre novamente para continuar."
			: error === "access"
				? "Acesso recusado. Confira sua conta com o administrador."
				: error === "provider"
					? "Serviço de acesso indisponível. Tente novamente em instantes."
					: error === "logout"
						? "Você saiu do Nexus. A sessão no Keycloak pode continuar ativa. Em um dispositivo compartilhado, peça ao administrador para revogar suas sessões."
						: "";
	return (
		<main className="relative isolate flex min-h-dvh flex-col justify-between overflow-hidden bg-[#080c0f] px-7 py-10 text-[#fff6e6] [--ink:#fff6e6] sm:p-16 lg:px-[10vw]">
			<img
				className="absolute inset-0 -z-20 size-full object-cover object-[62%_50%]"
				alt=""
				src={archiveArt.home}
			/>
			<div className="absolute inset-0 -z-10 bg-linear-to-t from-[#080c0f] via-[#080c0f]/65 to-[#080c0f]/40 sm:bg-linear-to-r sm:via-[#080c0f]/70 sm:to-transparent" />
			<span aria-label="Nexus" role="img">
				<NexusBrand />
			</span>
			<section className="my-auto max-w-lg py-16">
				<h1 className="text-balance font-serif text-6xl leading-[.98] tracking-tight sm:text-7xl">
					Volte à sua mesa.
				</h1>
				<p className="mt-5 max-w-sm text-lg leading-7">
					Entre no Nexus para consultar suas fichas e continuar a sessão.
				</p>
				{reason && (
					<p role="alert" className="mt-5 max-w-sm text-pretty text-amber-200">
						{reason}
					</p>
				)}
				<a
					href="/api/v1/auth/login"
					onClick={() => setBusy(true)}
					className="mt-9 inline-flex min-h-13 items-center rounded-lg bg-[#eac287] px-8 font-semibold text-[#19130e] hover:bg-[#ffe0ae] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-200"
				>
					{busy ? "Abrindo a página de acesso…" : "Entrar com SSO"}
				</a>
			</section>
		</main>
	);
}
export function ForbiddenPage() {
	return (
		<section className="mx-auto max-w-xl py-24">
			<h1 className="font-serif text-5xl">Acesso restrito</h1>
			<p className="my-5">
				Sua conta não tem permissão para abrir esta área. Fale com o
				administrador da mesa.
			</p>
			<Link
				className="inline-flex min-h-11 items-center font-semibold text-(--accent) underline"
				to="/"
			>
				Voltar ao início
			</Link>
		</section>
	);
}
export function Security() {
	const { data } = useQuery(sessionQuery);
	const logout = useMutation({
		meta: { notificationAction: NotificationAction.Logout },
		mutationFn: async () => {
			const res = await fetch("/api/v1/auth/logout", {
				method: "POST",
				headers: { "X-Nexus": "1" },
			});
			if (res.status !== 204 && res.status !== 503) throw new Error();
			client.clear();
			new BroadcastChannel("nexus-account").postMessage("logout");
			location.replace(res.ok ? "/login" : "/login?error=logout");
		},
	});
	return (
		<section className="mt-8 flex flex-wrap items-center justify-between gap-5 border-y border-(--edge) py-6">
			<div>
				<h2 className="font-serif text-3xl">Segurança</h2>
				<p className="mt-2">
					Keycloak ·{" "}
					{data?.role === "ADMIN" ? "Administrador (ADMIN)" : "Usuário (USER)"}
				</p>
				<p className="text-sm text-(--muted)">
					Último acesso{" "}
					{data?.lastLogin
						? new Date(data.lastLogin).toLocaleString("pt-BR")
						: "indisponível"}
				</p>
			</div>
			<RpgButton
				secondary
				loading={logout.isPending}
				onClick={() => logout.mutate()}
			>
				Sair da conta
			</RpgButton>
			{logout.isError && (
				<p role="alert">Não foi possível sair. Tente novamente.</p>
			)}
		</section>
	);
}
