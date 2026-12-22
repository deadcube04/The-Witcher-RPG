import { Link } from "@tanstack/react-router";
import { PiArrowRightThin, PiWarningCircleThin } from "react-icons/pi";
import { PageHeader } from "@/components/navigation/PageHeader";
import { AdminAccess } from "@/features/admin/AdminAccess";
import { ArchiveEyebrow } from "@/components/layout/ArchiveSurface";

export function AdminHomePage() {
	return (
		<AdminAccess>
			<PageHeader
				eyebrow="Administração"
				title="Ferramentas do NEXUS"
				description="Gerencie os acessos à mesa e consulte os registros da aplicação."
			/>
			<nav className="mb-8 divide-y divide-(--edge) border-y border-(--edge)">
				{(
					[
						[
							"/admin/users",
							"Usuários",
							"Contas, sessões e fichas dos jogadores",
						],
						[
							"/admin/permissions",
							"Permissões",
							"Acesso às funcionalidades por perfil",
						],
					] as const
				).map(([to, name, desc]) => (
					<Link
						key={to}
						to={to}
						className="flex items-center justify-between gap-4 py-5 hover:text-(--accent)"
					>
						<div>
							<h2 className="font-serif text-3xl">{name}</h2>
							<span className="text-sm text-(--muted)">{desc}</span>
						</div>
						<PiArrowRightThin className="size-6" aria-hidden />
					</Link>
				))}
			</nav>
			<div className="grid gap-5 @min-[50rem]:grid-cols-2">
				<section className="rounded-xl border border-(--edge)/60 bg-(--surface)">
					<Link
						to="/admin/errors"
						className="group grid min-h-36 gap-5 p-6 hover:bg-(--surface-raised) focus-visible:outline-2 md:grid-cols-[3rem_minmax(0,1fr)_auto] md:items-center md:p-8"
					>
						<PiWarningCircleThin
							aria-hidden="true"
							className="size-10 text-(--danger)"
						/>
						<span>
							<ArchiveEyebrow>Observabilidade / 01</ArchiveEyebrow>
							<span className="mt-2 block font-serif text-3xl">
								Erros da aplicação
							</span>
							<span className="mt-2 block text-sm text-(--muted)">
								Investigue ocorrências, resolva grupos e ajuste os prazos de
								retenção.
							</span>
						</span>
						<PiArrowRightThin aria-hidden="true" className="size-6" />
					</Link>
				</section>
				<section className="rounded-xl border border-(--edge)/60 bg-(--surface)">
					<Link
						to="/admin/supplements"
						className="block h-full rounded-xl hover:bg-(--surface-raised) p-6 focus-visible:outline-2 focus-visible:outline-(--accent) md:p-8"
					>
						<ArchiveEyebrow>Catálogo oficial</ArchiveEyebrow>
						<span className="mt-2 block font-serif text-3xl">
							Pendências do suplemento
						</span>
						<span className="mt-2 block text-sm text-(--muted)">
							Revise trechos incertos e corrija os dados oficiais com histórico.
						</span>
					</Link>
				</section>
			</div>
		</AdminAccess>
	);
}
